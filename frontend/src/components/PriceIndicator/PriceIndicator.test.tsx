import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import PriceIndicator from './PriceIndicator.tsx'
import { computeRowMetrics } from '../../utils/trafficMetrics.ts'

const dot = () => screen.getByTestId('price-indicator-dot')

describe('PriceIndicator', () => {
  it('печатает фактическую и максимальную цену по краям шкалы', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 600, approves: 20, usdMedian: 100 })} />)

    expect(screen.getByText('30.00$')).toBeInTheDocument()
    expect(screen.getByText('25.00$')).toBeInTheDocument()
  })

  // Цифры взяты из живого ответа /api/offers/traffic за 2026-08-01…2026-08-19.
  it('воспроизводит зелёную строку с боевых данных', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 56.94, approves: 14, usdMedian: 19.73 })} />)

    expect(dot()).toHaveAttribute('data-color', 'yellow')
    expect(screen.getByText('4.07$')).toBeInTheDocument()
    expect(screen.getByText('4.93$')).toBeInTheDocument()
  })

  it('воспроизводит красную строку с боевых данных', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 83.53, approves: 11, usdMedian: 14.02 })} />)

    expect(dot()).toHaveAttribute('data-color', 'red')
    expect(screen.getByText('7.59$')).toBeInTheDocument()
  })

  it('красит точку зелёным ниже 80 %', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 499, approves: 25, usdMedian: 100 })} />)

    expect(dot()).toHaveAttribute('data-color', 'green')
  })

  it('красит точку жёлтым ровно на 80 %', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 400, approves: 20, usdMedian: 100 })} />)

    expect(dot()).toHaveAttribute('data-color', 'yellow')
  })

  it('красит точку красным ровно на 100 %', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 500, approves: 20, usdMedian: 100 })} />)

    expect(dot()).toHaveAttribute('data-color', 'red')
  })

  it('ставит точку на риску при загрузке 100 %', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 500, approves: 20, usdMedian: 100 })} />)

    expect(dot()).toHaveStyle({ left: '75%' })
  })

  it('сдвигает точку левее риски при недоборе', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 250, approves: 20, usdMedian: 100 })} />)

    expect(dot()).toHaveStyle({ left: '37.5%' })
  })

  it('не выпускает точку за правый край при кратном превышении', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 5000, approves: 20, usdMedian: 100 })} />)

    expect(dot()).toHaveStyle({ left: '100%' })
  })

  it('апрувов нет, спенд есть — прочерк вместо цены и красная точка у правого края', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 100, approves: 0, usdMedian: 100 })} />)

    expect(screen.getByText('—')).toBeInTheDocument()
    expect(dot()).toHaveAttribute('data-color', 'red')
    expect(dot()).toHaveStyle({ left: '100%' })
  })

  it('данных нет вовсе — шкала не рисуется', () => {
    render(<PriceIndicator metrics={computeRowMetrics({ spend: 0, approves: 0, usdMedian: 0 })} />)

    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.queryByTestId('price-indicator-dot')).toBeNull()
  })
})
