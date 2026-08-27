import { memo } from 'react'
import { Box, Tooltip } from '@mui/material'
import type { SxProps, Theme } from '@mui/material'
import type { IndicatorColor, TrafficMetrics } from '../../utils/trafficMetrics.ts'
import {
  MAX_TICK_POSITION,
  formatPrice,
  formatRatio,
  resolveDotPosition,
  resolveIndicatorColor,
} from '../../utils/trafficMetrics.ts'

/**
 * Индикатор «Цена fact-max»: фактическая цена апрува слева, максимально
 * допустимая справа, между ними трек с точкой и риской порога.
 *
 * Все статические объекты стилей лежат на уровне модуля: `TrafficRow` обёрнут
 * в `memo`, а React Compiler в этом проекте не подключён, поэтому создание
 * новых объектов на каждый рендер обесценило бы мемоизацию строки.
 */

const DOT_COLORS: Record<IndicatorColor, string> = {
  green: '#2e7d32',
  yellow: '#f5b301',
  red: '#d32f2f',
  neutral: '#bdbdbd',
}

const rootSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  minWidth: 200,
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
}

const labelSx: SxProps<Theme> = {
  fontSize: '0.8125rem',
  lineHeight: 1,
}

const trackSx: SxProps<Theme> = {
  position: 'relative',
  flex: 1,
  minWidth: 64,
  height: 14,
  display: 'flex',
  alignItems: 'center',
}

const trackLineSx: SxProps<Theme> = {
  width: '100%',
  height: 2,
  borderRadius: 1,
  backgroundColor: '#1f1f1f',
}

const tickSx: SxProps<Theme> = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  left: `${MAX_TICK_POSITION * 100}%`,
  width: 2,
  transform: 'translateX(-50%)',
  backgroundColor: '#1f1f1f',
}

const dotBaseSx: SxProps<Theme> = {
  position: 'absolute',
  top: '50%',
  width: 9,
  height: 9,
  borderRadius: '50%',
  transform: 'translate(-50%, -50%)',
  boxShadow: '0 0 0 1.5px #ffffff',
}

const emptySx: SxProps<Theme> = {
  display: 'block',
  textAlign: 'center',
  color: 'text.disabled',
}

const PriceIndicator = ({ metrics }: { metrics: TrafficMetrics }) => {
  const dotPosition = resolveDotPosition(metrics.ratio)

  // Данных нет вовсе (кейс E-5 ТЗ): рисовать шкалу не от чего.
  if (dotPosition === null) {
    return <Box sx={emptySx}>—</Box>
  }

  const color = DOT_COLORS[resolveIndicatorColor(metrics.ratio)]
  const tooltip = `Fact ${formatPrice(metrics.priceFact)} / Max ${formatPrice(
    metrics.priceMax,
  )} — ${formatRatio(metrics.ratio)}`

  return (
    <Tooltip title={tooltip} arrow>
      <Box sx={rootSx}>
        <Box component="span" sx={labelSx}>
          {formatPrice(metrics.priceFact)}
        </Box>

        <Box sx={trackSx}>
          <Box sx={trackLineSx} />
          <Box sx={tickSx} />
          <Box
            data-testid="price-indicator-dot"
            data-color={resolveIndicatorColor(metrics.ratio)}
            sx={[
              dotBaseSx,
              { left: `${dotPosition * 100}%`, backgroundColor: color },
            ]}
          />
        </Box>

        <Box component="span" sx={labelSx}>
          {formatPrice(metrics.priceMax)}
        </Box>
      </Box>
    </Tooltip>
  )
}

export default memo(PriceIndicator)
