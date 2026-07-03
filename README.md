<h1 align="center">Combo Chart</h1>

<p align="center">Демо комбинированного графика на Highcharts — четыре серии, четыре оси, data-driven React-компонент</p>

<p align="center">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Highcharts" src="https://img.shields.io/badge/Highcharts-13-2CAFFE?style=flat-square">
  <img alt="Vitest" src="https://img.shields.io/badge/Vitest-4-6E9F18?style=flat-square&logo=vitest&logoColor=white">
  <img alt="ESLint" src="https://img.shields.io/badge/ESLint-flat_config-4B32C3?style=flat-square&logo=eslint&logoColor=white">
  <img alt="Prettier" src="https://img.shields.io/badge/code_style-prettier-F7B93E?style=flat-square&logo=prettier&logoColor=black">
</p>

![Combo chart demo](docs/screenshot.png)

---

## Обзор

Небольшое одностраничное демо-приложение на Vite + React + TypeScript, которое рендерит один график Highcharts, объединяющий **четыре серии четырёх разных типов** — `areaspline`, `column` (вертикальные столбцы), `spline` и `line` — на **четырёх левосторонне-стековых осях Y**. Вся логика оформлена как переиспользуемый data-driven компонент `<ComboChart>`; на одной странице поддерживается несколько независимых экземпляров — тултип каждого scoped к своему графику (подробности — в разделе [Тултип](#тултип)).

Слой данных полностью не зависит от Highcharts: `types.ts`, `validate.ts` и `build-option.ts` не импортируют библиотеку графиков вообще — это делает контракт данных портируемым и легко тестируемым в изоляции. Импорт Highcharts во время выполнения происходит только в одном месте — `combo-chart.tsx`.

Компонент рендерит любое число серий — ничего в коде рендеринга не завязано жёстко на четыре эталонные серии, всё выводится из `ChartData`. Передайте 2, 4 или 12 серий — работает одинаково.

## Стек технологий

| Категория   | Технология                      | Детали                              |
| ----------- | ------------------------------- | ----------------------------------- |
| Сборка      | Vite 8                          | dev-сервер + production-бандл       |
| UI          | React 19                        | —                                   |
| Язык        | TypeScript 6                    | strict mode                         |
| Графики     | Highcharts 13                   | + highcharts-react-official         |
| Тесты       | Vitest 4                        | + jsdom + @testing-library/jest-dom |
| Линт/формат | ESLint (flat config) + Prettier | —                                   |

## Структура проекта

```
combo-chart/
├─ docs/
│  ├─ screenshot.png        # демо-скриншот
│  └─ tooltip.png           # тултип рядом с точками категории
├─ public/
│  ├─ data.example.json     # JSON-копия reference-data
│  └─ favicon.svg
├─ src/
│  ├─ types.ts              # контракт данных (без Highcharts)
│  ├─ validate.ts           # validateChartData + ChartDataError
│  ├─ build-option.ts       # чистый ChartData → Highcharts.Options
│  ├─ combo-chart.tsx       # единственный runtime-импорт Highcharts
│  ├─ reference-data.ts     # эталонный датасет (4 серии)
│  ├─ app.tsx               # демо-страница
│  ├─ main.tsx
│  └─ index.css
├─ test/
│  ├─ build-option.test.ts
│  ├─ validate.test.ts
│  ├─ trapezoid.test.ts
│  ├─ chart-error-boundary.test.ts
│  ├─ data-parity.test.ts
│  └─ setup-tests.ts        # матчеры @testing-library/jest-dom
├─ index.html
├─ tsconfig.json            # strict, самодостаточный (npx tsc --noEmit)
├─ vite.config.ts           # Vite + Vitest (jsdom, globals)
└─ package.json
```

## Контракт данных

```ts
export type SeriesType = 'area' | 'areaspline' | 'spline' | 'line' | 'bar' // bar -> Highcharts "column"
export type SeriesSymbol = 'circle' | 'square' | 'diamond' | 'triangle'
export type SeriesUnit = '%' | '$' | ''

export interface ChartSeries {
  name: string
  type: SeriesType
  data: (number | null)[] // выравнивается позиционно с ChartData.categories; null = разрыв
  color?: string // hex/rgb; по умолчанию — палитра Highcharts
  yAxis?: number // индекс в списке осей Y (мультиось); по умолчанию 0
  unit?: SeriesUnit // единица для оси/тултипа; по умолчанию ''
  symbol?: SeriesSymbol // символ маркера; по умолчанию 'circle'
  yAxisMax?: number // явный максимум для оси Y этой серии
  lineWidth?: number // толщина линии в px (для spline/line)
  markerColor?: string // hex/rgb, переопределяет цвет маркера точки
  zones?: { value?: number; color: string }[] // цветовые зоны вдоль серии
}

export interface ChartData {
  categories: string[] // например строки 'DD.MM.YYYY'
  series: ChartSeries[]
}

export interface RenderOptions {
  title?: string
  plotBackgroundColor?: string // по умолчанию '#FCEBEB'
  animationDuration?: number // мс, по умолчанию 1000
  axisMinFactor?: number // доля диапазона оси, зарезервированная ниже нуля; по умолчанию 0 (min оси = -yAxisMax * factor)
}
```

### Соответствие типов

| `ChartSeries.type` | Тип Highcharts | Примечание                             |
| ------------------ | -------------- | -------------------------------------- |
| `area`             | `area`         | `fillOpacity: 0.6`                     |
| `areaspline`       | `areaspline`   | сглаженная заливка, `fillOpacity: 0.6` |
| `spline`           | `spline`       | сглаженная кривая                      |
| `line`             | `line`         | прямые сегменты                        |
| `bar`              | `column`       | **вертикальные** столбцы               |

### Мультиось (`yAxis` + `unit`)

Каждая серия указывает на ось Y по индексу через `yAxis`. `buildOption` собирает **уникальные** индексы, строит по одной оси на индекс (все с `min: 0`, все стекуются **слева**) и форматирует подписи каждой оси по `unit` владеющей серии:

| `unit` | Формат подписи оси | Значение в тултипе |
| ------ | ------------------ | ------------------ |
| `'$'`  | `${value}`         | `44.36`            |
| `'%'`  | `{value}%`         | `161.47`           |
| `''`   | `{value}`          | `36`               |

`unit` влияет только на подпись оси. Тултип всегда показывает голое число независимо от `unit`, потому что `formatValue` намеренно вызывается с пустой единицей измерения — это зафиксировано отдельной проверкой в `build-option.test.ts`.

## Быстрый старт

### Требования

- Node ≥ 22
- npm

### Установка

```bash
npm install
npm run dev
```

Приложение поднимется на http://localhost:5173.

## Команды

| Команда              | Что делает                                                    |
| -------------------- | ------------------------------------------------------------- |
| `npm run dev`        | dev-сервер (http://localhost:5173)                            |
| `npm run build`      | проверка типов (`tsc --noEmit`) + production-сборка в `dist/` |
| `npm run preview`    | предпросмотр production-сборки                                |
| `npm run lint`       | ESLint                                                        |
| `npm run format`     | Prettier                                                      |
| `npm run typecheck`  | `tsc --noEmit`                                                |
| `npm run test`       | Vitest                                                        |
| `npm run test:watch` | Vitest в watch-режиме                                         |

## Тестирование

Unit-тесты на Vitest покрывают `buildOption` и `validateChartData`: сборку опций Highcharts из `ChartData`, соответствие типов серий, мультиось и форматирование значений, а также нормализацию/валидацию входных данных (пустые массивы, неизвестный `type`, паддинг/усечение серий, коэрсия `NaN`/`±Infinity` в `null`). TypeScript работает в strict-режиме, `tsc --noEmit` — часть `npm run build`. Поведение тултипа и пиксельные детали позиционирования зафиксированы тестами.

## Тултип

![Тултип рядом с точками категории](docs/tooltip.png)

- Тултип общий: одна карточка перечисляет все серии для наведённой категории.
- Тултип data-anchored, в стиле `position: 'average'` из Chart.js: якорь — это (x категории, среднее y наведённых точек). Курсор лишь **выбирает** категорию, карточка **паркуется** в якоре и не следует за мышью.
- Карточка размещается сбоку от наведённого столбца с отступом 31px (измерено по эталонной записи). Приоритет размещения: справа от столбца → слева → сдвиг к краю графика с уменьшенным отступом → центр на якоре как последний вариант (только когда ничто не может обойти наведённые точки, например средняя категория на узких графиках). Правая граница — это край графика, а не край области построения; пустое поле справа даёт средней категории место встать рядом со своими точками.
- Переход между категориями анимируется 400ms glide с `cubic-bezier(0.25, 1, 0.5, 1)`, управляемым CSS custom properties `--tt-dur` / `--tt-ease` на `.highcharts-tooltip-container`. Механизм: `outside: true` вместе с `animation: false`, поэтому Highcharts на каждом refresh пишет сырые `left`/`top`, а CSS-переход сглаживает движение.
- При уходе мыши карточка уезжает к центру области построения с фейдом (`.leaving`, 300ms opacity).
- Первый показ не анимируется — класс `.no-anim` подавляет начальный слайд-ин из угла.
- Несколько экземпляров на страницу: анимационная логика привязана к собственному outside-контейнеру тултипа каждого графика (`chart.tooltip.container`), поэтому несколько `<ComboChart>` на одной странице анимируются независимо.

## Использование компонента

```tsx
<ComboChart data={chartData} options={{ plotBackgroundColor: '#FCEBEB', animationDuration: 1000 }} />
```

- `data` — обязательный `ChartData` (любое число серий).
- `options` — опциональный `RenderOptions`.
- Обёртка компонента: `width: 100%`, `height: 424px`, перестраивается при изменении размера контейнера через `ResizeObserver`.

`validateChartData()` запускается первой и:

- бросает типизированную `ChartDataError` на пустой массив `series` / `categories` или неизвестный `type`;
- дополняет `null`-ами или обрезает любую серию, чья длина не совпадает с `categories.length` (с предупреждением);
- приводит `NaN` / `±Infinity` к `null`, сохраняя явные `null`-разрывы;
- допускает **любое** число серий (не только 4).

## Эталонные данные

Приложение поставляется с эталонным датасетом из 4 категорий и 4 серий (`src/reference-data.ts`, JSON-копия в [`public/data.example.json`](public/data.example.json)):

```json
{
  "categories": ["10.06.2026", "11.06.2026", "12.06.2026", "13.06.2026", "14.06.2026"],
  "series": [
    {
      "name": "Cost",
      "type": "areaspline",
      "color": "#FFF39C",
      "unit": "$",
      "yAxis": 0,
      "yAxisMax": 75,
      "data": [2.04, 25.85, 44.36, 55.65, 63.75]
    },
    {
      "name": "CPA",
      "type": "bar",
      "color": "#356FFD",
      "unit": "$",
      "yAxis": 1,
      "yAxisMax": 80,
      "data": [0.68, 0.86, 1.23, 0.79, 0.71]
    },
    {
      "name": "ROI confirmed",
      "type": "spline",
      "color": "#0C8400",
      "markerColor": "#35BF00",
      "unit": "%",
      "yAxis": 2,
      "yAxisMax": 763,
      "lineWidth": 5,
      "zones": [{ "value": 75, "color": "#3BC201" }, { "color": "#0C8400" }],
      "data": [610.78, 180.5, 161.47, 56.33, 357.25]
    },
    {
      "name": "Conversions",
      "type": "line",
      "color": "#B500FE",
      "unit": "",
      "yAxis": 3,
      "yAxisMax": 124,
      "symbol": "square",
      "data": [3, 30, 36, 70, 90]
    }
  ]
}
```

Загрузить его во время выполнения:

```tsx
const data: ChartData = await fetch('/data.example.json').then((r) => r.json())
return <ComboChart data={data} />
```

## Заметки

- Графики — Highcharts (используется здесь для персонального демо).
- Цвета и диапазоны осей намеренно хранятся в слое данных / `build-option`, чтобы их было легко подкручивать во время визуального QA.
