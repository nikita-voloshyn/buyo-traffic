import { describe, it, expect } from 'vitest'
import {
  round,
  safeAvg,
  safePercentage,
  renderThree,
  renderThreeFixed,
  renderCRThreeFixed,
} from './math'

describe('round', () => {
  it('обрезает до двух знаков', () => {
    expect(round(1.234)).toBe(1.23)
    expect(round(1.235)).toBe(1.24)
    expect(round(25)).toBe(25)
  })

  it('переживает отрицательные и нулевые значения', () => {
    expect(round(-100.005)).toBe(-100)
    expect(round(0)).toBe(0)
  })

  // Документирует существующее поведение, а не желаемое. Половинки округляются
  // по двоичному представлению, а не по десятичной записи: 1.005 * 100 даёт
  // 100.49999999999999 и уезжает вниз, тогда как 2.675 * 100 даёт ровно 267.5
  // и уезжает вверх. Расхождение в цент здесь допустимо, но полагаться на
  // предсказуемое округление половинок нельзя.
  it('округляет по представлению float, а не по десятичной записи', () => {
    expect(round(1.005)).toBe(1)
    expect(round(8.165)).toBe(8.16)
    expect(round(2.675)).toBe(2.68)
  })
})

describe('safeAvg', () => {
  it('делит, когда делитель положителен', () => {
    expect(safeAvg(500, 20)).toBe(25)
    expect(safeAvg(1, 3)).toBe(0.33)
  })

  it('возвращает 0 вместо деления на ноль', () => {
    expect(safeAvg(500, 0)).toBe(0)
    expect(safeAvg(0, 0)).toBe(0)
  })
})

describe('safePercentage', () => {
  it('считает долю в процентах', () => {
    expect(safePercentage(20, 100)).toBe(20)
    expect(safePercentage(1, 3)).toBe(33.33)
  })

  it('возвращает 0, когда числитель равен нулю', () => {
    expect(safePercentage(0, 100)).toBe(0)
  })

  // Известный пробел: страховка стоит на числителе, а не на знаменателе.
  // Сейчас недостижимо, потому что во всех вызовах числитель является
  // подмножеством знаменателя, но новый вызов с нулевым знаменателем выведет
  // Infinity прямо в ячейку таблицы. Новые метрики этой функцией не пользуются.
  it('отдаёт Infinity при нулевом знаменателе', () => {
    expect(safePercentage(5, 0)).toBe(Infinity)
  })
})

describe('renderThree', () => {
  it('склеивает только заполненные периоды', () => {
    expect(renderThree(10, 5, 2)).toBe('10/5/2')
    expect(renderThree(10, undefined, undefined)).toBe('10')
    expect(renderThree(10, 5, undefined, '%')).toBe('10/5%')
  })

  // Нулевой второй период отбрасывается наравне с отсутствующим, потому что
  // проверка идёт на truthiness. Для колонок «Цена fact-max» и «Минус» это
  // означает, что переиспользовать renderThree* нельзя: ноль там значим.
  it('теряет нулевые значения периодов', () => {
    expect(renderThree(10, 0, 0)).toBe('10')
  })
})

describe('renderThreeFixed', () => {
  it('форматирует до двух знаков и вешает суффикс', () => {
    expect(renderThreeFixed(1.5, undefined, undefined, '$')).toBe('1.50$')
    expect(renderThreeFixed(1.5, 2, undefined, '$')).toBe('1.50/2.00$')
  })

  it('падает на отсутствующем первом значении', () => {
    expect(() => renderThreeFixed(undefined)).toThrow(TypeError)
  })
})

describe('renderCRThreeFixed', () => {
  it('показывает прочерк, когда кликов нет', () => {
    expect(renderCRThreeFixed(5, 0, 0, 0, '%')).toBe('—')
  })

  it('форматирует значение, когда клики есть', () => {
    expect(renderCRThreeFixed(5.126, 100, 0, 0, '%')).toBe('5.13%')
  })
})
