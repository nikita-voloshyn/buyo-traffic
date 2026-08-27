import { describe, it, expect } from 'vitest'
import {
  KPI_RATE,
  MAX_TICK_POSITION,
  DOT_MIN_POSITION,
  DOT_MAX_POSITION,
  computeRowMetrics,
  computeSummaryMetrics,
  resolveIndicatorColor,
  resolveDotPosition,
  formatPrice,
  formatMinus,
  formatRatio,
} from './trafficMetrics'

// Матрица §6 ТЗ. Колонки: спенд, апрувы, средний чек $.
const E1 = { spend: 500, approves: 20, usdMedian: 100 } //  fact 25.00, max 25.00 — ровно 100 %
const E2 = { spend: 400, approves: 20, usdMedian: 100 } //  fact 20.00, max 25.00 — ровно 80 %
const E3 = { spend: 600, approves: 20, usdMedian: 100 } //  fact 30.00, max 25.00 — 120 %
const E4 = { spend: 100, approves: 0, usdMedian: 100 } //   апрувов нет, спенд есть
const E5 = { spend: 0, approves: 0, usdMedian: 0 } //       данных нет вовсе
const E6 = { spend: 0, approves: 15, usdMedian: 100 } //    апрувы без спенда
const E7 = { spend: 300, approves: 10, usdMedian: 0 } //    порога окупаемости нет
const E8 = { spend: 500, approves: 25, usdMedian: 100 } //  fact 20.00, max 25.00 — ровно 80 %
const E9 = { spend: 499, approves: 25, usdMedian: 100 } //  fact 19.96, max 25.00 — 79.84 %

describe('константы', () => {
  it('KPI_RATE равен 25 % по решению D-1', () => {
    expect(KPI_RATE).toBe(0.25)
  })

  it('риска «Цена max» стоит на 75 % ширины трека', () => {
    expect(MAX_TICK_POSITION).toBe(0.75)
  })
})

describe('computeRowMetrics — матрица граничных случаев §6', () => {
  it('E-1: фактическая цена равна максимальной — перерасхода нет', () => {
    const m = computeRowMetrics(E1)

    expect(m.priceFact).toBe(25)
    expect(m.priceMax).toBe(25)
    expect(m.ratio).toBe(1)
    expect(m.minus).toBe(0)
  })

  it('E-2: ровно 80 % — граница жёлтой зоны, перерасхода нет', () => {
    const m = computeRowMetrics(E2)

    expect(m.priceFact).toBe(20)
    expect(m.priceMax).toBe(25)
    expect(m.ratio).toBeCloseTo(0.8, 10)
    expect(m.minus).toBe(0)
  })

  it('E-3: превышение на 20 % даёт минус, равный разнице на все апрувы', () => {
    const m = computeRowMetrics(E3)

    expect(m.priceFact).toBe(30)
    expect(m.priceMax).toBe(25)
    expect(m.ratio).toBeCloseTo(1.2, 10)
    expect(m.minus).toBe(-100)
  })

  it('E-4: апрувов нет, но спенд есть — в минус уходит вся потраченная сумма', () => {
    const m = computeRowMetrics(E4)

    expect(m.priceFact).toBeNull()
    expect(m.priceMax).toBe(25)
    expect(m.ratio).toBe(Number.POSITIVE_INFINITY)
    expect(m.minus).toBe(-100)
  })

  it('E-5: данных нет вовсе — всё нулевое, индикатор не рисуется', () => {
    const m = computeRowMetrics(E5)

    expect(m.priceFact).toBeNull()
    expect(m.priceMax).toBe(0)
    expect(m.ratio).toBeNull()
    expect(m.minus).toBe(0)
  })

  it('E-6: апрувы без спенда — нулевая цена, зелёная зона, минуса нет', () => {
    const m = computeRowMetrics(E6)

    expect(m.priceFact).toBe(0)
    expect(m.priceMax).toBe(25)
    expect(m.ratio).toBe(0)
    expect(m.minus).toBe(0)
  })

  it('E-7: нулевой средний чек — порога нет, в минус уходит весь спенд', () => {
    const m = computeRowMetrics(E7)

    expect(m.priceFact).toBe(30)
    expect(m.priceMax).toBe(0)
    expect(m.ratio).toBe(Number.POSITIVE_INFINITY)
    expect(m.minus).toBe(-300)
  })

  it('E-8: ровно 80 % при другом числе апрувов — поведение то же', () => {
    const m = computeRowMetrics(E8)

    expect(m.priceFact).toBe(20)
    expect(m.ratio).toBeCloseTo(0.8, 10)
    expect(m.minus).toBe(0)
  })

  it('E-9: 79.84 % — на волосок ниже границы, перерасхода нет', () => {
    const m = computeRowMetrics(E9)

    expect(m.priceFact).toBe(19.96)
    expect(m.ratio).toBeCloseTo(0.7984, 10)
    expect(m.minus).toBe(0)
  })
})

describe('computeRowMetrics — устойчивость', () => {
  it('ни один путь не возвращает NaN', () => {
    for (const input of [E1, E2, E3, E4, E5, E6, E7, E8, E9]) {
      const m = computeRowMetrics(input)

      expect(Number.isNaN(m.priceMax)).toBe(false)
      expect(Number.isNaN(m.minus)).toBe(false)
      expect(m.priceFact === null || !Number.isNaN(m.priceFact)).toBe(true)
      expect(m.ratio === null || !Number.isNaN(m.ratio)).toBe(true)
    }
  })

  it('минус никогда не бывает положительным', () => {
    for (const input of [E1, E2, E3, E4, E5, E6, E7, E8, E9]) {
      expect(computeRowMetrics(input).minus).toBeLessThanOrEqual(0)
    }
  })

  it('priceMax и minus всегда конечны', () => {
    for (const input of [E1, E2, E3, E4, E5, E6, E7, E8, E9]) {
      const m = computeRowMetrics(input)

      expect(Number.isFinite(m.priceMax)).toBe(true)
      expect(Number.isFinite(m.minus)).toBe(true)
    }
  })

  it('строковые DECIMAL из ответа API приводятся к числам', () => {
    const m = computeRowMetrics({
      spend: '600' as unknown as number,
      approves: '20' as unknown as number,
      usdMedian: '100' as unknown as number,
    })

    expect(m.priceFact).toBe(30)
    expect(m.minus).toBe(-100)
  })

  it('мусорные значения не протекают в результат', () => {
    const m = computeRowMetrics({
      spend: Number.NaN,
      approves: undefined as unknown as number,
      usdMedian: null as unknown as number,
    })

    expect(m.priceFact).toBeNull()
    expect(m.priceMax).toBe(0)
    expect(m.ratio).toBeNull()
    expect(m.minus).toBe(0)
  })

  // Минус считается как priceMax × approves − spend, а не через округлённую
  // цену за апрув: при 100 $ на 3 апрува вторая форма дала бы −9.99.
  it('минус не накапливает ошибку округления цены за апрув', () => {
    const m = computeRowMetrics({ spend: 100, approves: 3, usdMedian: 120 })

    expect(m.priceFact).toBe(33.33)
    expect(m.priceMax).toBe(30)
    expect(m.minus).toBe(-10)
  })
})

describe('resolveIndicatorColor — пороги §3.4', () => {
  it('зелёный до 79.99 % включительно', () => {
    expect(resolveIndicatorColor(0)).toBe('green')
    expect(resolveIndicatorColor(0.5)).toBe('green')
    expect(resolveIndicatorColor(0.7999)).toBe('green')
  })

  it('жёлтый от 80.00 % до 99.99 % включительно', () => {
    expect(resolveIndicatorColor(0.8)).toBe('yellow')
    expect(resolveIndicatorColor(0.9)).toBe('yellow')
    expect(resolveIndicatorColor(0.9999)).toBe('yellow')
  })

  it('красный от 100 % и выше', () => {
    expect(resolveIndicatorColor(1)).toBe('red')
    expect(resolveIndicatorColor(1.2)).toBe('red')
    expect(resolveIndicatorColor(12)).toBe('red')
  })

  it('бесконечная загрузка — красный', () => {
    expect(resolveIndicatorColor(Number.POSITIVE_INFINITY)).toBe('red')
  })

  it('отсутствие данных — нейтральный', () => {
    expect(resolveIndicatorColor(null)).toBe('neutral')
  })

  // Порог проверяется по проценту, округлённому до двух знаков: без этого
  // 99.995 % осталось бы жёлтым из-за представления float.
  it('99.995 % округляется до 100 % и становится красным', () => {
    expect(resolveIndicatorColor(0.99995)).toBe('red')
  })

  it('матричные кейсы дают ожидаемые цвета', () => {
    expect(resolveIndicatorColor(computeRowMetrics(E1).ratio)).toBe('red')
    expect(resolveIndicatorColor(computeRowMetrics(E2).ratio)).toBe('yellow')
    expect(resolveIndicatorColor(computeRowMetrics(E3).ratio)).toBe('red')
    expect(resolveIndicatorColor(computeRowMetrics(E4).ratio)).toBe('red')
    expect(resolveIndicatorColor(computeRowMetrics(E5).ratio)).toBe('neutral')
    expect(resolveIndicatorColor(computeRowMetrics(E6).ratio)).toBe('green')
    expect(resolveIndicatorColor(computeRowMetrics(E7).ratio)).toBe('red')
    expect(resolveIndicatorColor(computeRowMetrics(E8).ratio)).toBe('yellow')
    expect(resolveIndicatorColor(computeRowMetrics(E9).ratio)).toBe('green')
  })
})

describe('resolveDotPosition', () => {
  it('масштабирует загрузку так, что 100 % попадает на риску', () => {
    expect(resolveDotPosition(1)).toBeCloseTo(MAX_TICK_POSITION, 10)
    expect(resolveDotPosition(0.5)).toBeCloseTo(0.375, 10)
  })

  it('не прижимает точку вплотную к левому краю', () => {
    expect(resolveDotPosition(0)).toBe(DOT_MIN_POSITION)
  })

  it('не выпускает точку за правый край при экстремальной загрузке', () => {
    expect(resolveDotPosition(12)).toBe(DOT_MAX_POSITION)
    expect(resolveDotPosition(Number.POSITIVE_INFINITY)).toBe(DOT_MAX_POSITION)
  })

  it('без данных позиции нет', () => {
    expect(resolveDotPosition(null)).toBeNull()
  })
})

describe('computeSummaryMetrics', () => {
  it('удельные величины берёт от агрегатов, а минус — переданной суммой', () => {
    const m = computeSummaryMetrics({
      spend: 1000,
      approves: 40,
      usdMedian: 100,
      minusTotal: -157.5,
    })

    expect(m.priceFact).toBe(25)
    expect(m.priceMax).toBe(25)
    expect(m.minus).toBe(-157.5)
  })

  // Проверяет решение D-2 на цифрах: сумма построчных минусов не равна
  // минусу, посчитанному от агрегатов, потому что прибыльная строка гасит
  // убыточную.
  it('сумма построчных минусов не совпадает с минусом от агрегатов', () => {
    const losing = computeRowMetrics(E3) //  −100, спенд 600, апрувы 20
    const winning = computeRowMetrics(E6) //    0, спенд   0, апрувы 15

    const summary = computeSummaryMetrics({
      spend: 600,
      approves: 35,
      usdMedian: 100,
      minusTotal: losing.minus + winning.minus,
    })

    expect(summary.minus).toBe(-100)

    const naive = computeRowMetrics({ spend: 600, approves: 35, usdMedian: 100 })
    expect(naive.minus).toBe(0)
  })
})

describe('форматирование', () => {
  it('цена печатается с двумя знаками и знаком доллара', () => {
    expect(formatPrice(30)).toBe('30.00$')
    expect(formatPrice(19.96)).toBe('19.96$')
    expect(formatPrice(null)).toBe('—')
  })

  it('нулевой минус печатается как 0, а не как 0.00$', () => {
    expect(formatMinus(0)).toBe('0')
    expect(formatMinus(-100)).toBe('-100.00$')
  })

  it('загрузка печатается в процентах', () => {
    expect(formatRatio(1.2)).toBe('120.00%')
    expect(formatRatio(Number.POSITIVE_INFINITY)).toBe('∞')
    expect(formatRatio(null)).toBe('—')
  })
})
