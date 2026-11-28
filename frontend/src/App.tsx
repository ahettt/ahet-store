import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import {
  useListCategories,
  useListProducts,
} from './api/generated/catalog/catalog'
import type {
  CategoryOut,
  ProductOut,
} from './api/generated/onlineStoreAPI.schemas'
import { Breadcrumbs, type Crumb } from './components/Breadcrumbs'
import { CategoryTree } from './components/CategoryTree'
import { ProductCard } from './components/ProductCard'
import { buildCategoryTree, subtreeCounts } from './lib/categoryTree'

type SortKey = 'newest' | 'popular' | 'price-asc' | 'price-desc' | 'discount'

// Labels live in the catalog dictionary under sort.<value>.
const SORT_OPTIONS: { value: SortKey; labelKey: string }[] = [
  { value: 'newest', labelKey: 'sort.newest' },
  { value: 'popular', labelKey: 'sort.popular' },
  { value: 'price-asc', labelKey: 'sort.priceAsc' },
  { value: 'price-desc', labelKey: 'sort.priceDesc' },
  { value: 'discount', labelKey: 'sort.discount' },
]

function effectivePrice(product: ProductOut): number {
  return Number(product.discount_price ?? product.price)
}

function discountAmount(product: ProductOut): number {
  if (product.discount_price == null) return 0
  return Number(product.price) - Number(product.discount_price)
}

// A price bound from the URL: a non-negative number, or null when absent/junk.
function parsePrice(raw: string | null): number | null {
  if (raw == null || raw.trim() === '') return null
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : null
}

function withinPrice(
  product: ProductOut,
  min: number | null,
  max: number | null,
): boolean {
  const price = effectivePrice(product)
  if (min != null && price < min) return false
  if (max != null && price > max) return false
  return true
}

function sortProducts(products: ProductOut[], sortBy: SortKey): ProductOut[] {
  const sorted = [...products]
  switch (sortBy) {
    case 'price-asc':
      sorted.sort((a, b) => effectivePrice(a) - effectivePrice(b))
      break
    case 'price-desc':
      sorted.sort((a, b) => effectivePrice(b) - effectivePrice(a))
      break
    case 'discount':
      sorted.sort((a, b) => discountAmount(b) - discountAmount(a))
      break
    case 'newest':
    default:
      // No created_at on the model; id descending is the recency proxy.
      sorted.sort((a, b) => b.id - a.id)
      break
  }
  return sorted
}

// Sidebar price range. Draft values live locally and are committed on submit,
// so typing a bound doesn't refilter the grid on every keystroke.
function PriceFilter({
  min,
  max,
  onApply,
}: {
  min: number | null
  max: number | null
  onApply: (min: number | null, max: number | null) => void
}) {
  const { t } = useTranslation('catalog')
  const [from, setFrom] = useState(min == null ? '' : String(min))
  const [to, setTo] = useState(max == null ? '' : String(max))

  // Follow the URL when it changes elsewhere (browser back, reset, a shared link).
  useEffect(() => {
    setFrom(min == null ? '' : String(min))
    setTo(max == null ? '' : String(max))
  }, [min, max])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onApply(parsePrice(from), parsePrice(to))
  }

  const inputClass =
    'w-full min-w-0 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 shadow-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'

  return (
    <form onSubmit={submit} className="mb-4 rounded-md border border-gray-200 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-900">{t('priceFilter.title')}</span>
        {(min != null || max != null) && (
          <button
            type="button"
            onClick={() => onApply(null, null)}
            className="text-xs text-brand hover:underline"
          >
            {t('priceFilter.reset')}
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <input
          inputMode="numeric"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          placeholder={t('priceFilter.from')}
          aria-label={t('priceFilter.fromLabel')}
          className={inputClass}
        />
        <span className="shrink-0 text-gray-400">—</span>
        <input
          inputMode="numeric"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder={t('priceFilter.to')}
          aria-label={t('priceFilter.toLabel')}
          className={inputClass}
        />
      </div>
      <button
        type="submit"
        className="mt-2 w-full rounded-md bg-ink px-3 py-1.5 text-sm font-medium text-ink-fg transition hover:bg-ink-hover"
      >
        {t('priceFilter.apply')}
      </button>
    </form>
  )
}

function App() {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const { t } = useTranslation('catalog')
  const [searchParams, setSearchParams] = useSearchParams()
  const query = (searchParams.get('q') ?? '').trim()

  const productsQuery = useListProducts()
  const categoriesQuery = useListCategories()
  const searchQuery = useListProducts(
    { q: query },
    { query: { enabled: query.length > 0 } },
  )

  // Sort, category and price range live in the URL, so a reload — or a link
  // pasted to someone else — restores exactly what the shopper was looking at.
  const updateParams = (mutate: (params: URLSearchParams) => void) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        mutate(next)
        return next
      },
      { replace: true },
    )

  const rawSort = searchParams.get('sort')
  const sortBy: SortKey = SORT_OPTIONS.some((o) => o.value === rawSort)
    ? (rawSort as SortKey)
    : 'newest'
  const setSortBy = (next: SortKey) =>
    updateParams((params) => {
      if (next === 'newest') params.delete('sort')
      else params.set('sort', next)
    })

  const rawCategoryId = Number(searchParams.get('categoryId'))
  const selectedCategoryId =
    Number.isInteger(rawCategoryId) && rawCategoryId > 0 ? rawCategoryId : null

  const priceMin = parsePrice(searchParams.get('priceMin'))
  const priceMax = parsePrice(searchParams.get('priceMax'))
  const setPriceRange = (min: number | null, max: number | null) =>
    updateParams((params) => {
      if (min == null) params.delete('priceMin')
      else params.set('priceMin', String(min))
      if (max == null) params.delete('priceMax')
      else params.set('priceMax', String(max))
    })
  const [expanded, setExpanded] = useState<Set<number>>(new Set())

  // Store-wide popularity ranking (Trending Engine) for the "all products" view.
  const popularQuery = useListProducts(
    { sort: 'popular' },
    {
      query: {
        enabled:
          sortBy === 'popular' &&
          query.length === 0 &&
          selectedCategoryId === null,
      },
    },
  )

  // Products for the selected category — the API cascades to the whole subtree.
  // Popularity is server-ordered; other sorts are applied client-side below.
  const categoryQuery = useListProducts(
    {
      category: selectedCategoryId ?? undefined,
      sort: sortBy === 'popular' ? 'popular' : undefined,
    },
    { query: { enabled: selectedCategoryId != null && query.length === 0 } },
  )

  // Auto-expand the path to the selected category (e.g. arriving via a deep
  // link or a product-page breadcrumb) so its place in the tree is visible.
  useEffect(() => {
    if (selectedCategoryId == null) return
    const cats = categoriesQuery.data?.data ?? []
    const selected = cats.find((c) => c.id === selectedCategoryId)
    if (!selected) return
    setExpanded((prev) => {
      const next = new Set(prev)
      next.add(selected.id)
      for (const ancestor of selected.ancestors ?? []) next.add(ancestor.id)
      return next
    })
  }, [selectedCategoryId, categoriesQuery.data])

  if (productsQuery.isLoading || categoriesQuery.isLoading) {
    return <p className="p-6 text-gray-500">{t('loadingProducts')}</p>
  }
  if (productsQuery.isError || categoriesQuery.isError) {
    const err = productsQuery.error ?? categoriesQuery.error
    return (
      <p className="p-6 text-red-600">
        {t('loadError', { error: String(err) })}
      </p>
    )
  }

  const allProducts = productsQuery.data?.data ?? []
  // Price filtering is client-side, like sorting: the catalog endpoint returns
  // the full list in one call. Category counts follow the filter, so the
  // sidebar shows how many products actually match.
  const products = allProducts.filter((p) => withinPrice(p, priceMin, priceMax))
  const categories = categoriesQuery.data?.data ?? []
  const tree = buildCategoryTree(categories)
  const counts = subtreeCounts(products)
  const selectedCategory = categories.find((c) => c.id === selectedCategoryId)

  // Popularity ranking (product id → global position) for the "all products"
  // grouped view, so sections stay category-grouped while ordered by popularity.
  const popularRank = new Map(
    (popularQuery.data?.data ?? []).map((p, i) => [p.id, i] as const),
  )
  const byPopularity = (a: ProductOut, b: ProductOut) =>
    (popularRank.get(a.id) ?? Infinity) - (popularRank.get(b.id) ?? Infinity)

  const selectCategory = (id: number | null) =>
    updateParams((params) => {
      if (id == null) params.delete('categoryId')
      else params.set('categoryId', String(id))
      // Leaving search mode when the user starts browsing categories.
      params.delete('q')
    })

  const toggleExpand = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // Breadcrumb trail for the selected category: All products / …ancestors / self.
  const categoryCrumbs: Crumb[] = selectedCategory
    ? [
        { label: t('allProducts'), onClick: () => selectCategory(null) },
        ...(selectedCategory.ancestors ?? []).map((a) => ({
          label: a.name,
          onClick: () => selectCategory(a.id),
        })),
        { label: selectedCategory.name },
      ]
    : []

  const categoryProducts = (categoryQuery.data?.data ?? []).filter((p) =>
    withinPrice(p, priceMin, priceMax),
  )
  const sortedCategoryProducts =
    sortBy === 'popular'
      ? categoryProducts
      : sortProducts(categoryProducts, sortBy)

  const hasPriceFilter = priceMin != null || priceMax != null
  const visibleCount =
    selectedCategoryId === null ? products.length : sortedCategoryProducts.length
  const noPriceMatches =
    hasPriceFilter && visibleCount === 0 && !categoryQuery.isLoading

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 sm:p-6 lg:flex-row lg:gap-8 lg:p-8">
      <aside className="w-full shrink-0 lg:w-64">
        {/* On phones the filters and category list fold away so products come first. */}
        <button
          type="button"
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
          className="flex w-full items-center justify-between rounded-md border border-gray-200 px-3 py-2 text-sm font-medium text-gray-900 lg:hidden"
        >
          {t('filters')}
          <span aria-hidden="true">{filtersOpen ? '−' : '+'}</span>
        </button>
        <div className={`${filtersOpen ? 'mt-3' : 'hidden'} lg:mt-0 lg:block`}>
        {/* Price filter applies to the category/all views; search is server-ranked,
            so hide it there rather than show an active filter that does nothing. */}
        {!query && <PriceFilter min={priceMin} max={priceMax} onApply={setPriceRange} />}
        <nav className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => selectCategory(null)}
            className={`flex items-center justify-between rounded-md border-l-2 px-3 py-2 text-left text-sm transition ${
              !query && selectedCategoryId === null
                ? 'border-gray-900 bg-gray-100 font-semibold text-gray-900'
                : 'border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            <span className="truncate">{t('allProducts')}</span>
            <span className="ml-2 shrink-0 text-xs text-gray-400">
              {products.length}
            </span>
          </button>

          <CategoryTree
            nodes={tree}
            selectedId={query ? null : selectedCategoryId}
            expanded={expanded}
            counts={counts}
            onSelect={selectCategory}
            onToggle={toggleExpand}
          />
        </nav>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        {query ? (
          <SearchResults query={query} search={searchQuery} />
        ) : (
          <>
            <div className="mb-6 flex items-center justify-between gap-4">
              <div className="min-w-0">
                {selectedCategory && <Breadcrumbs crumbs={categoryCrumbs} />}
              </div>
              <label className="flex shrink-0 items-center gap-2 text-sm text-gray-600">
                <span>{t('sort.label')}</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 shadow-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(option.labelKey)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {noPriceMatches ? (
              <p className="rounded-md border border-gray-200 p-6 text-center text-gray-500">
                {t('noPriceMatches')}
              </p>
            ) : selectedCategoryId === null ? (
              <AllProductsView
                products={products}
                categories={categories}
                sortBy={sortBy}
                byPopularity={byPopularity}
              />
            ) : (
              <>
                {selectedCategory && (
                  <h1 className="mb-5 text-2xl font-bold text-gray-900">
                    {selectedCategory.name}
                  </h1>
                )}
                {categoryQuery.isLoading ? (
                  <p className="text-gray-500">{t('common:loading')}</p>
                ) : (
                  <CategoryGrid products={sortedCategoryProducts} />
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}

function AllProductsView({
  products,
  categories,
  sortBy,
  byPopularity,
}: {
  products: ProductOut[]
  categories: CategoryOut[]
  sortBy: SortKey
  byPopularity: (a: ProductOut, b: ProductOut) => number
}) {
  // One slider per TOP-LEVEL (root) category, containing every product beneath
  // it — instead of a slider per leaf/brand category. A product's root is the
  // first entry of its category's ancestor path (or the category itself when it
  // is already a root).
  const { t } = useTranslation('catalog')
  const roots = categories.filter((c) => c.parent_id == null)
  const rootIdOf = (p: ProductOut) => p.category.ancestors?.[0]?.id ?? p.category.id
  const sections = roots
    .map((root) => {
      const inRoot = products.filter((p) => rootIdOf(p) === root.id)
      return {
        category: root,
        items:
          sortBy === 'popular'
            ? [...inRoot].sort(byPopularity)
            : sortProducts(inRoot, sortBy),
      }
    })
    .filter((section) => section.items.length > 0)

  if (sections.length === 0) {
    return <p className="text-gray-500">{t('noProductsYet')}</p>
  }

  return (
    <div className="flex flex-col gap-6">
      {sections.map(({ category, items }) => (
        <section key={category.id}>
          <h2 className="mb-4 text-xl font-semibold text-gray-900">
            {category.name}
          </h2>
          <div className="flex snap-x gap-6 overflow-x-auto overflow-y-hidden scrollbar-hide py-4">
            {items.map((product) => (
              <div key={product.id} className="w-64 shrink-0 snap-start">
                <ProductCard product={product} noZoom />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function SearchResults({
  query,
  search,
}: {
  query: string
  search: {
    data?: { data: ProductOut[] }
    isLoading: boolean
    isError: boolean
  }
}) {
  const { t } = useTranslation('catalog')
  const results = search.data?.data ?? []

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-gray-900">
        {t('search.title', { query })}
      </h1>
      <p className="mb-6 text-sm text-gray-500">
        {search.isLoading
          ? t('search.searching')
          : t('search.found', { count: results.length })}
      </p>

      {search.isError ? (
        <p className="text-red-600">{t('search.error')}</p>
      ) : search.isLoading ? null : results.length === 0 ? (
        <p className="text-gray-500">{t('search.empty')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  )
}

function CategoryGrid({ products }: { products: ProductOut[] }) {
  const { t } = useTranslation('catalog')
  if (products.length === 0) {
    return <p className="text-gray-500">{t('emptyCategory')}</p>
  }
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  )
}

export default App
