/**
 * Расчёт колонок «Цена fact-max» и «Минус» таблицы Трафик.
 *
 * Источник требований — docs/tz/traffic-price-columns.md (§3 формулы,
 * §6 матрица граничных случаев, §9 решения D-1…D-3).
 *
 * Модуль намеренно не импортирует React: все функции чистые и покрываются
 * юнит-тестами без рендера.
 */

/** Доля среднего чека, задающая максимально допустимую цену апрува (решение D-1). */
export const KPI_RATE = 0.25

/** Позиция риски «Цена max» на треке индикатора: 75 % ширины = ratio 100 %. */
export const MAX_TICK_POSITION = 0.75

/** Точка не прижимается вплотную к краям трека, иначе она сливается с ним. */
export const DOT_MIN_POSITION = 0.04
export const DOT_MAX_POSITION = 1

export type IndicatorColor = 'green' | 'yellow' | 'red' | 'neutral'

export interface TrafficMetricsInput {
  /** Спенд за период, USD. */
  spend: number
  /** Количество апрувов за период. */
  approves: number
  /** Средний чек апрува, USD (`row.first.usd_median`). */
  usdMedian: number
}

export interface TrafficMetrics {
  /** Спенд / Апрувы. `null`, когда апрувов нет и делить не на что. */
  priceFact: number | null
  /** Сред. чек $ × KPI_RATE. `0`, когда среднего чека нет. */
  priceMax: number
  /**
   * Загрузка индикатора: `priceFact / priceMax`.
   *
   * `Infinity` — порога окупаемости нет либо апрувов нет при ненулевом спенде:
   * трактуется как превышение (решение D-3).
   * `null` — данных нет вовсе: ни спенда, ни апрувов, ни чека.
   */
  ratio: number | null
  /** Перерасход сверх порога. Всегда `≤ 0`. */
  minus: number
}

const round2 = (value: number) => Math.round(value * 100) / 100

/**
 * Приводит значение из ответа API к конечному числу.
 * DECIMAL-поля SQLAlchemy могут прийти строкой, а не числом.
 */
const toFinite = (value: unknown): number => {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/**
 * Метрики одной строки таблицы.
 *
 * Минус считается как `priceMax × approves − spend`, а не как
 * `(priceMax − priceFact) × approves`. Формулы алгебраически равны, но первая
 * не делит на `approves` и не умножает результат деления обратно, поэтому не
 * накапливает ошибку округления: при spend = 100 и approves = 3 вторая форма
 * дала бы −9.99 вместо −10.00.
 */
export const computeRowMetrics = (input: TrafficMetricsInput): TrafficMetrics => {
  const spend = toFinite(input.spend)
  const approves = toFinite(input.approves)
  const usdMedian = toFinite(input.usdMedian)

  const priceMaxRaw = usdMedian > 0 ? usdMedian * KPI_RATE : 0
  const priceFactRaw = approves > 0 ? spend / approves : null

  let ratio: number | null
  if (priceFactRaw === null) {
    ratio = spend > 0 ? Number.POSITIVE_INFINITY : null
  } else if (priceMaxRaw > 0) {
    ratio = priceFactRaw / priceMaxRaw
  } else {
    ratio = priceFactRaw > 0 ? Number.POSITIVE_INFINITY : null
  }

  let minus = 0
  if (approves <= 0) {
    minus = spend > 0 ? -spend : 0
  } else if (priceFactRaw !== null && priceFactRaw > priceMaxRaw) {
    minus = priceMaxRaw * approves - spend
  }

  return {
    priceFact: priceFactRaw === null ? null : round2(priceFactRaw),
    priceMax: round2(priceMaxRaw),
    ratio,
    minus: round2(minus),
  }
}

/**
 * Метрики итоговой строки.
 *
 * `priceFact` и `priceMax` — величины удельные и считаются от агрегатов, как
 * и остальные удельные показатели футера. `minus` — величина аддитивная и
 * приходит суммой построчных значений (решение D-2): расчёт от агрегатов
 * позволил бы прибыльным потокам компенсировать убыточные.
 */
export const computeSummaryMetrics = (
  input: TrafficMetricsInput & { minusTotal: number },
): TrafficMetrics => ({
  ...computeRowMetrics(input),
  minus: round2(toFinite(input.minusTotal)),
})

/**
 * Цвет точки индикатора (§3.4 ТЗ).
 *
 * Решение принимается по проценту, округлённому до двух знаков, иначе
 * значение вида 99.995 % попало бы в жёлтую зону из-за плавающей точки.
 */
export const resolveIndicatorColor = (ratio: number | null): IndicatorColor => {
  if (ratio === null) return 'neutral'
  if (!Number.isFinite(ratio)) return 'red'

  const percentage = Math.round(ratio * 10000) / 100
  if (percentage >= 100) return 'red'
  if (percentage >= 80) return 'yellow'
  return 'green'
}

/** Позиция точки на треке, доля ширины `[0, 1]`. `null` — трек не рисуется. */
export const resolveDotPosition = (ratio: number | null): number | null => {
  if (ratio === null) return null
  if (!Number.isFinite(ratio)) return DOT_MAX_POSITION

  return clamp(ratio * MAX_TICK_POSITION, DOT_MIN_POSITION, DOT_MAX_POSITION)
}

/** `30` → `"30.00$"`. Для отсутствующего значения — прочерк. */
export const formatPrice = (value: number | null): string =>
  value === null ? '—' : `${value.toFixed(2)}$`

/** Ноль показывается как `0`, а не как `0.00$` — так требует §5 FR-3 ТЗ. */
export const formatMinus = (value: number): string =>
  value < 0 ? `${value.toFixed(2)}$` : '0'

/** `1.2` → `"120%"`. Для бесконечной загрузки — `∞`. */
export const formatRatio = (ratio: number | null): string => {
  if (ratio === null) return '—'
  if (!Number.isFinite(ratio)) return '∞'

  return `${(Math.round(ratio * 10000) / 100).toFixed(2)}%`
}
