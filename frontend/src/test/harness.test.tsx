import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

// Проверяет саму обвязку: jsdom поднят, плагин react трансформирует JSX,
// матчеры jest-dom подключены из setup.ts. Ломается раньше и понятнее, чем
// предметный тест, если обвязка разъедется после обновления зависимостей.
const Probe = ({ label }: { label: string }) => <output>{label}</output>

describe('test harness', () => {
  it('рендерит компонент в jsdom и применяет матчеры jest-dom', () => {
    render(<Probe label="ready" />)

    expect(screen.getByText('ready')).toBeInTheDocument()
  })
})
