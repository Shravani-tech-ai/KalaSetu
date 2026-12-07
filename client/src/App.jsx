import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api, money } from './services/api';
import { labels } from './i18n/labels';

const CartContext = createContext(null);
const useCart = () => useContext(CartContext);
const artGlyphs = { madhubani: '✿', warli: '◉', pattachitra: '❋', bidri: '✧' };
const artColors = { madhubani: 'from-orange-100 to-rose-200', warli: 'from-amber-100 to-stone-300', pattachitra: 'from-red-100 to-yellow-200', bidri: 'from-slate-200 to-indigo-200' };
const artVideos = {
  madhubani: { id: 'poMQGbiyR1c', title: 'Madhubani Painting for Beginners: Step-by-Step Tutorial' },
  warli: { id: 'lYDtAqcP9IY', title: 'Warli Painting on Canvas: Beginner-Friendly Tutorial' },
  pattachitra: { id: 'L1FvM9J74TM', title: 'The Hands Behind Jagannath: Pattachitra and the Artisans of Puri' },
  bidri: { id: 'GhSWqu-UZxg', title: 'How Bidriware Is Made: Silver Inlay and Bidar Fort Soil' },
};

function ArtMark({ slug = 'madhubani', large = false }) {
  return <div className={`art-mark bg-gradient-to-br ${artColors[slug] || artColors.madhubani} ${large ? 'h-52 text-8xl' : 'h-36 text-6xl'}`}><span>{artGlyphs[slug] || '✿'}</span></div>;
}

function ArtProcessVideo({ slug }) {
  const video = artVideos[slug];
  if (!video) return null;
  const watchUrl = `https://www.youtube.com/watch?v=${video.id}`;
  return <section className="art-process-video" aria-label={`${slug} making video`}>
    <div className="section-heading"><div><p className="eyebrow">Watch the craft</p><h2>{video.title}</h2></div><a className="text-link" href={watchUrl} target="_blank" rel="noreferrer">Open on YouTube ↗</a></div>
    <div className="video-frame"><iframe key={slug} src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&mute=1&playsinline=1&rel=0`} title={video.title} loading="eager" allow="autoplay; encrypted-media; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
    <p className="muted small">The video starts muted when you open this tab. Use the player controls to turn on sound.</p>
  </section>;
}

// Local artwork is served by Express from /uploads. If a file is missing,
// keep the warm illustrated placeholder instead of showing a broken icon.
function ArtworkImage({ src, alt, slug = 'madhubani', large = false, className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return <div className={`art-mark bg-gradient-to-br ${artColors[slug] || artColors.madhubani} ${large ? 'h-52 text-8xl' : 'h-36 text-6xl'} ${className}`} role="img" aria-label={alt}>
      <span aria-hidden="true">{artGlyphs[slug] || '✿'}</span>
    </div>;
  }
  return <img className={`art-image ${large ? 'h-52' : 'h-36'} ${className}`} src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />;
}

function useRequest(path, fallback = null) {
  const [data, setData] = useState(fallback); const [error, setError] = useState(''); const [busy, setBusy] = useState(true);
  useEffect(() => { let alive = true; setBusy(true); api(path).then((value) => { if (alive) setData(value); }).catch((reason) => { if (alive) setError(reason.message); }).finally(() => { if (alive) setBusy(false); }); return () => { alive = false; }; }, [path]);
  return { data, setData, error, busy };
}

function App() {
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('kalasetu-cart')) || []; } catch { return []; } });
  const [language, setLanguage] = useState(() => localStorage.getItem('kalasetu-language') || 'en');
  useEffect(() => localStorage.setItem('kalasetu-cart', JSON.stringify(cart)), [cart]);
  useEffect(() => localStorage.setItem('kalasetu-language', language), [language]);
  const cartApi = useMemo(() => ({ cart, setCart, add(item) { setCart((old) => { const found = old.find((row) => row.key === item.key); return found ? old.map((row) => row.key === item.key ? { ...row, quantity: row.quantity + 1 } : row) : [...old, { ...item, quantity: 1 }]; }); }, remove(key) { setCart((old) => old.filter((row) => row.key !== key)); } }), [cart]);
  return <AuthProvider><CartContext.Provider value={cartApi}><Shell language={language} setLanguage={setLanguage} /><Routes>
    <Route path="/" element={<Home />} /><Route path="/discover" element={<ArtFormsPage />} /><Route path="/art-forms/:slug" element={<ArtFormPage />} />
    <Route path="/shop" element={<ShopPage />} /><Route path="/products/:id" element={<ProductPage />} /><Route path="/artisans/:id" element={<ArtisanPage />} />
    <Route path="/cart" element={<CartPage />} /><Route path="/orders" element={<Protected roles={['BUYER']}><OrdersPage /></Protected>} />
    <Route path="/learn" element={<CoursesPage />} /><Route path="/courses/:id" element={<CoursePage />} /><Route path="/learning" element={<Protected roles={['BUYER']}><LearningPage /></Protected>} />
    <Route path="/materials" element={<KitsPage />} /><Route path="/artisan" element={<Protected roles={['ARTISAN']}><SellerPage /></Protected>} /><Route path="/admin" element={<Protected roles={['ADMIN']}><AdminPage /></Protected>} />
    <Route path="/account" element={<AccountPage />} /><Route path="*" element={<NotFound />} />
  </Routes><SiteFooter /></CartContext.Provider></AuthProvider>;
}

function Shell({ language, setLanguage }) {
  const { user, signOut } = useAuth(); const { cart } = useCart(); const t = labels[language];
  return <header className="site-header"><div className="nav-wrap">
    <Link to="/" className="brand"><span className="brand-symbol">✿</span>KalaSetu</Link>
    <nav className="main-nav"><Link to="/discover">{t.discover}</Link><Link to="/shop">{t.shop}</Link><Link to="/learn">{t.learn}</Link><Link to="/materials">{t.materials}</Link></nav>
    <div className="nav-actions"><button className="language-toggle" onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}>{language === 'en' ? 'हिंदी' : 'English'}</button><Link className="cart-link" to="/cart">{t.cart}<span>{cart.reduce((n, row) => n + row.quantity, 0)}</span></Link>{user ? <><Link className="user-chip" to={user.role === 'ARTISAN' ? '/artisan' : user.role === 'ADMIN' ? '/admin' : '/learning'}>{user.name.split(' ')[0]}</Link><button className="plain-button" onClick={signOut}>{t.signOut}</button></> : <Link to="/account" className="sign-in-link">{t.signIn}</Link>}</div>
  </div><div className="mobile-nav"><Link to="/discover">{t.discover}</Link><Link to="/shop">{t.shop}</Link><Link to="/learn">{t.learn}</Link><Link to="/materials">{t.materials}</Link></div></header>;
}

function Protected({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/account" replace />;
  if (!roles.includes(user.role)) return <main className="page-wrap"><Notice tone="error">This page is not available for your account.</Notice></main>;
  return children;
}

function SiteFooter() { return <footer className="footer"><div><Link className="brand footer-brand" to="/">✿ KalaSetu</Link><p>Living traditions. Fair exchange. Shared learning.</p></div><div><p>Made with care for India's folk artists.</p><a className="text-link" href="/IMAGE_CREDITS.md" target="_blank" rel="noreferrer">Image credits</a></div></footer>; }
function Notice({ children, tone = 'info' }) { return <div className={`notice notice-${tone}`} role="status">{children}</div>; }
function PageIntro({ eyebrow, title, children }) { return <div className="page-intro"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{children && <p className="intro-copy">{children}</p>}</div>; }
function Loading() { return <div className="page-wrap"><p className="muted">Loading KalaSetu…</p></div>; }
function DataError({ error }) { return error ? <Notice tone="error">{error}</Notice> : null; }
function ProductCard({ product }) {
  const { add } = useCart(); const slug = product.artForm?.slug || 'madhubani';
  const imagePath = product.imagePaths?.split(',')[0];
  return <article className="catalog-card"><Link to={`/products/${product.id}`}><ArtworkImage src={imagePath} alt={`${product.title}, ${product.artForm?.name || 'folk art'} artwork`} slug={slug} /><div className="card-body"><p className="eyebrow">{product.artForm?.name}</p><h3>{product.title}</h3><p className="muted small">By {product.artisan?.displayName} · {product.artisan?.village}</p><strong>{money(product.price)}</strong></div></Link><button className="small-button" onClick={() => add({ key: `PRODUCT-${product.id}`, type: 'PRODUCT', id: product.id, title: product.title, price: product.price, artSlug: slug, imagePath })}>{labels[localStorage.getItem('kalasetu-language') || 'en'].addToCart}</button></article>;
}
function productPayload(fields, image) {
  const body = new FormData();
  Object.entries(fields).forEach(([key, value]) => body.append(key, String(value)));
  if (image) body.append('image', image);
  return body;
}
function CourseCard({ course }) { return <Link className="catalog-card course-card" to={`/courses/${course.id}`}><ArtMark slug={course.artForm?.slug} /><div className="card-body"><p className="eyebrow">{course.artForm?.name} · {course.lessons?.length || 0} lessons</p><h3>{course.title}</h3><p className="muted small">Taught by {course.artisan?.displayName}</p><strong>{money(course.price)}</strong></div></Link>; }
function SectionHeading({ label, title, link, linkText = 'View all' }) { return <div className="section-heading"><div><p className="eyebrow">{label}</p><h2>{title}</h2></div>{link && <Link to={link} className="text-link">{linkText} ↗</Link>}</div>; }

function Home() {
  const forms = useRequest('/art-forms', []); const products = useRequest('/products', []); const courses = useRequest('/courses', []);
  if (forms.busy) return <Loading />;
  const artisans = [...new Map((products.data || []).map((product) => [product.artisan.id, product.artisan])).values()];
  return <main><section className="hero"><div className="hero-inner"><div><p className="eyebrow">Art lives when it is shared</p><h1>Meet the hands behind India's folk art.</h1><p className="hero-copy">Discover living traditions, shop directly from artisans, and learn the craft from its makers.</p><div className="button-row"><Link className="button button-clay" to="/discover">Explore traditions</Link><Link className="button button-quiet" to="/shop">Browse the shop</Link></div><div className="hero-note"><span>✦</span> Artisan-led · Thoughtfully made · Fair trade</div></div><div className="hero-art"><span className="hero-flower">✿</span><div className="hero-caption"><strong>Living traditions</strong><span>Madhubani · Warli · Pattachitra · Bidri</span></div></div></div></section>
    <section className="page-wrap section-pad"><SectionHeading label="Discover" title="Stories rooted in place" link="/discover" /><div className="form-grid">{(forms.data || []).map((form) => <Link to={`/art-forms/${form.slug}`} className="form-card" key={form.id}><ArtworkImage src={form.galleryPaths?.[0]} alt={`${form.name} artwork from ${form.stateRegion}`} slug={form.slug} /><div><h3>{form.name}</h3><p>{form.stateRegion}</p></div><span className="arrow">↗</span></Link>)}</div></section>
    <section className="section-band"><div className="page-wrap section-pad"><SectionHeading label="Made by hand" title="Trending artworks" link="/shop" /><div className="product-grid">{(products.data || []).slice(0, 4).map((p) => <ProductCard product={p} key={p.id} />)}</div></div></section>
    <section className="page-wrap section-pad"><SectionHeading label="Learn from makers" title="New short courses" link="/learn" />{courses.error && <DataError error={courses.error} />}<div className="product-grid">{(courses.data || []).slice(0, 2).map((course) => <CourseCard course={course} key={course.id} />)}</div></section>
    {artisans.length > 0 && <section className="artisan-feature page-wrap"><div className="artisan-seal">✺</div><div><p className="eyebrow">Meet an artisan</p><h2>{artisans[0].displayName}</h2><p>{artisans[0].village}, {artisans[0].region}</p><p className="muted">A maker keeping a living tradition alive, one careful detail at a time.</p><Link className="text-link" to={`/artisans/${artisans[0].id}`}>Read the artisan's story ↗</Link></div></section>}
  </main>;
}

function ArtFormsPage() {
  const { data = [], error, busy } = useRequest('/art-forms', []);
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow="Discover" title="Art forms and their stories">Explore the history, motifs and process behind each tradition.</PageIntro><DataError error={error} /><div className="form-grid form-grid-large">{data.map((form) => <Link to={`/art-forms/${form.slug}`} className="form-card" key={form.id}><ArtworkImage src={form.galleryPaths?.[0]} alt={`${form.name} artwork from ${form.stateRegion}`} slug={form.slug} large /><div><h2>{form.name}</h2><p>{form.stateRegion}</p><p className="muted">{form.history}</p></div><span className="arrow">↗</span></Link>)}</div></main>;
}

function ArtFormPage() {
  const { slug } = useParams(); const { data: form, error, busy } = useRequest(`/art-forms/${slug}`); const [tab, setTab] = useState('story');
  if (busy) return <Loading />;
  if (error) return <main className="page-wrap"><DataError error={error} /></main>;
  return <main><section className="art-hero page-wrap"><ArtworkImage src={form.galleryPaths?.[0]} alt={`${form.name} folk artwork`} slug={form.slug} large /><div><p className="eyebrow">Art form · {form.stateRegion}</p><h1>{form.name}</h1><p>{form.history}</p></div></section><section className="page-wrap"><div className="tabs"><button className={tab === 'story' ? 'active' : ''} onClick={() => setTab('story')}>Story & process</button><button className={tab === 'shop' ? 'active' : ''} onClick={() => setTab('shop')}>Shop ({form.products.length})</button><button className={tab === 'learn' ? 'active' : ''} onClick={() => setTab('learn')}>Learn ({form.courses.length})</button></div>
    {tab === 'story' && <div className="story-content"><div className="story-grid"><article className="content-panel"><h2>Motifs and meaning</h2><p>{form.motifs}</p><h3>Symbolism</h3><p>{form.symbolism}</p><h3>How it is made</h3><ol className="steps">{form.processSteps.split(';').map((step, index) => <li key={step}><span>{index + 1}</span>{step.trim()}</li>)}</ol></article><div><p className="eyebrow">A closer look</p><div className="gallery-grid">{form.galleryPaths.map((src, i) => <ArtworkImage key={src} src={src} alt={`${form.name} folk artwork, gallery image ${i + 1}`} slug={form.slug} />)}</div><Notice>Each artwork carries the maker's own interpretation of this tradition.</Notice></div></div><ArtProcessVideo slug={form.slug} /></div>}
    {tab === 'shop' && <div className="product-grid">{form.products.map((p) => <ProductCard product={p} key={p.id} />)}</div>}
    {tab === 'learn' && <div className="product-grid">{form.courses.map((c) => <CourseCard course={c} key={c.id} />)}</div>}
  </section></main>;
}

function ShopPage() {
  const [search, setSearch] = useSearchParams(); const artForm = search.get('artForm') || ''; const [minPrice, setMin] = useState(search.get('minPrice') || ''); const [maxPrice, setMax] = useState(search.get('maxPrice') || '');
  const path = `/products?${new URLSearchParams({ ...(artForm ? { artForm } : {}), ...(minPrice ? { minPrice } : {}), ...(maxPrice ? { maxPrice } : {}) })}`;
  const { data = [], error, busy } = useRequest(path, []); const forms = useRequest('/art-forms', []);
  function updateForm(value) { setSearch(value ? { artForm: value } : {}); }
  return <main className="page-wrap"><PageIntro eyebrow="The KalaSetu shop" title="Made slowly, meant to be kept">Shop directly from folk artisans and find the story behind every piece.</PageIntro><div className="filter-bar"><label>Art form<select value={artForm} onChange={(event) => updateForm(event.target.value)}><option value="">All traditions</option>{(forms.data || []).map((form) => <option key={form.id} value={form.slug}>{form.name}</option>)}</select></label><label>Min price ₹<input type="number" min="0" placeholder="0" value={minPrice} onChange={(event) => setMin(event.target.value)} /></label><label>Max price ₹<input type="number" min="0" placeholder="Any" value={maxPrice} onChange={(event) => setMax(event.target.value)} /></label></div><DataError error={error} />{busy ? <Loading /> : data.length ? <div className="product-grid">{data.map((product) => <ProductCard product={product} key={product.id} />)}</div> : <Notice>No artworks match these filters.</Notice>}</main>;
}

function ProductPage() {
  const { id } = useParams(); const { data: p, error, busy } = useRequest(`/products/${id}`); const { add } = useCart();
  if (busy) return <Loading />;
  if (error) return <main className="page-wrap"><DataError error={error} /></main>;
  const share = Math.round((1 - p.artisan.commission) * 100);
  const imagePath = p.imagePaths?.split(',')[0];
  return <main className="page-wrap detail-grid"><ArtworkImage src={imagePath} alt={`${p.title}, ${p.artForm.name} folk artwork`} slug={p.artForm.slug} large /><div><p className="eyebrow">{p.artForm.name} · {p.artForm.stateRegion}</p><h1>{p.title}</h1><p className="price-large">{money(p.price)}</p><p>{p.description}</p><div className="trust-card"><strong>{labels[localStorage.getItem('kalasetu-language') || 'en'].fairTrade}: {share}% goes to the artisan</strong><p>Your purchase supports the maker and their practice.</p></div><button className="button button-clay" onClick={() => add({ key: `PRODUCT-${p.id}`, type: 'PRODUCT', id: p.id, title: p.title, price: p.price, artSlug: p.artForm.slug, imagePath })}>Add to cart</button><div className="artisan-story"><p className="eyebrow">The maker</p><h2>{p.artisan.displayName}</h2><p className="muted">{p.artisan.village}, {p.artisan.region}</p><p>{p.artisan.story}</p><Link className="text-link" to={`/artisans/${p.artisan.id}`}>More from this artisan ↗</Link></div></div></main>;
}

function ArtisanPage() {
  const { id } = useParams(); const { data: artisan, error, busy } = useRequest(`/artisans/${id}`);
  if (busy) return <Loading />;
  if (error) return <main className="page-wrap"><DataError error={error} /></main>;
  return <main className="page-wrap"><section className="artisan-profile"><div className="artisan-seal">✿</div><div><p className="eyebrow">Artisan · {artisan.village}, {artisan.region}</p><h1>{artisan.displayName}</h1><p>{artisan.story}</p></div></section><SectionHeading label="From the studio" title="Artworks" /><div className="product-grid">{artisan.products.map((p) => <ProductCard key={p.id} product={p} />)}</div><SectionHeading label="Learn with the maker" title="Courses" /><div className="product-grid">{artisan.courses.map((c) => <CourseCard key={c.id} course={c} />)}</div></main>;
}

function CartPage() {
  const { cart, setCart, remove } = useCart(); const navigate = useNavigate(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const { user } = useAuth(); const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0); const t = labels[localStorage.getItem('kalasetu-language') || 'en'];
  async function checkout() {
    if (!user) { navigate('/account'); return; }
    setBusy(true); setError('');
    try { const order = await api('/checkout', { method: 'POST', body: JSON.stringify({ items: cart.map((item) => ({ type: item.type, id: item.id, quantity: item.quantity })) }) }); setCart([]); navigate('/orders', { state: { message: `Order #${order.id} placed and paid using mock checkout.` } }); }
    catch (reason) { setError(reason.message); } finally { setBusy(false); }
  }
  return <main className="page-wrap"><PageIntro eyebrow="Your basket" title={t.cart}>Items are reserved when you complete mock checkout.</PageIntro>{error && <Notice tone="error">{error}</Notice>}{cart.length === 0 ? <div className="empty-state"><p>Your cart is waiting for something handmade.</p><Link to="/shop" className="button button-clay">Browse artworks</Link></div> : <div className="cart-layout"><div className="cart-list">{cart.map((item) => <div className="cart-row" key={item.key}><ArtworkImage src={item.imagePath} alt={`${item.title} folk artwork`} slug={item.artSlug} /><div className="cart-info"><h3>{item.title}</h3><p>{money(item.price)} each</p><div className="quantity-control"><button onClick={() => setCart(cart.map((row) => row.key === item.key ? { ...row, quantity: Math.max(1, row.quantity - 1) } : row))}>−</button><span>{item.quantity}</span><button onClick={() => setCart(cart.map((row) => row.key === item.key ? { ...row, quantity: row.quantity + 1 } : row))}>+</button></div></div><strong>{money(item.price * item.quantity)}</strong><button className="remove-button" onClick={() => remove(item.key)}>Remove</button></div>)}</div><aside className="summary-card"><h2>Order summary</h2><p><span>Subtotal</span><strong>{money(total)}</strong></p><p><span>Delivery</span><strong>Calculated later</strong></p><div className="summary-total"><span>Total</span><strong>{money(total)}</strong></div><button disabled={busy} className="button button-clay full-width" onClick={checkout}>{busy ? 'Placing order…' : `${t.buyNow} · mock checkout`}</button><p className="muted tiny">This demo marks the order as paid. No real payment is collected.</p></aside></div>}</main>;
}

function OrdersPage() {
  const { data = [], error, busy } = useRequest('/orders'); const { state } = useNavigateState();
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow="Your purchases" title="My orders" />{state?.message && <Notice tone="success">{state.message}</Notice>}<DataError error={error} />{!data.length && <Notice>Your orders will appear here after checkout.</Notice>}<div className="stack-list">{data.map((order) => <article className="order-card" key={order.id}><div className="section-heading compact"><div><p className="eyebrow">Order #{order.id} · {new Date(order.createdAt).toLocaleDateString()}</p><h2>{order.status.toLowerCase()} · {order.paymentStatus.toLowerCase()}</h2></div><strong>{money(order.total)}</strong></div>{order.items.map((item) => <p className="order-line" key={item.id}>{item.titleSnapshot} <span>× {item.quantity} · {money(item.unitPrice * item.quantity)}</span></p>)}</article>)}</div></main>;
}

function useNavigateState() { // Read the confirmation state without adding another dependency.
  const [state] = useState(() => window.history.state?.usr || null); return { state };
}

function CoursesPage() {
  const { data = [], error, busy } = useRequest('/courses', []);
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow="Learn from the makers" title="A craft, one lesson at a time">Short, practical courses taught by artisans. Enroll with mock checkout and return to your lessons anytime.</PageIntro><DataError error={error} />{!data.length ? <Notice>No courses are listed yet.</Notice> : <div className="product-grid">{data.map((course) => <CourseCard key={course.id} course={course} />)}</div>}</main>;
}

function CoursePage() {
  const { id } = useParams(); const { data: course, error, busy } = useRequest(`/courses/${id}`); const { user } = useAuth(); const navigate = useNavigate(); const [notice, setNotice] = useState(''); const [failure, setFailure] = useState(''); const [working, setWorking] = useState(false);
  if (busy) return <Loading />;
  if (error) return <main className="page-wrap"><DataError error={error} /></main>;
  const bundle = course.courseKits?.[0];
  async function buy(type) {
    if (!user) { navigate('/account'); return; }
    setWorking(true); setFailure('');
    try { const item = type === 'BUNDLE' ? { type, courseId: course.id, kitId: bundle.kit.id, quantity: 1 } : type === 'KIT' ? { type, id: bundle.kit.id, quantity: 1 } : { type: 'COURSE', id: course.id, quantity: 1 }; const order = await api('/checkout', { method: 'POST', body: JSON.stringify({ items: [item] }) }); setNotice(type === 'KIT' ? `Kit order #${order.id} placed.` : `You're enrolled! Order #${order.id} was paid with mock checkout.`); }
    catch (reason) { setFailure(reason.message); } finally { setWorking(false); }
  }
  return <main className="page-wrap detail-grid course-detail"><ArtMark slug={course.artForm.slug} large /><div><p className="eyebrow">{course.artForm.name} · {course.lessons.length} lessons</p><h1>{course.title}</h1><p className="muted">With {course.artisan.displayName} · {course.artisan.village}</p><p>{course.description}</p><p className="price-large">{money(course.price)}</p>{notice && <Notice tone="success">{notice} <Link to="/learning">Go to My Learning →</Link></Notice>}{failure && <Notice tone="error">{failure}</Notice>}<div className="button-row"><button disabled={working} className="button button-clay" onClick={() => buy('COURSE')}>{working ? 'Please wait…' : 'Enroll · mock checkout'}</button>{bundle && <button disabled={working} className="button button-outline" onClick={() => buy('BUNDLE')}>Course + kit · 10% off</button>}</div>
    <div className="content-panel lesson-list"><h2>Course lessons</h2>{course.lessons.map((lesson, index) => <div key={lesson.id} className="lesson-row"><span className="lesson-number">{String(index + 1).padStart(2, '0')}</span><div><strong>{lesson.title}</strong><p className="muted small">Video lesson · opens after enrollment</p></div></div>)}</div>
    {bundle && <div className="trust-card"><p className="eyebrow">Recommended materials</p><h3>{bundle.kit.title}</h3><p>{bundle.kit.description}</p><p>Separate prices {money(course.price + bundle.kit.price)} · bundle {money((course.price + bundle.kit.price) * (1 - bundle.discount))}</p><div className="button-row"><button className="text-button" onClick={() => buy('KIT')}>Buy kit · {money(bundle.kit.price)}</button><button className="text-button" onClick={() => buy('BUNDLE')}>Buy course + kit bundle ↗</button></div></div>}</div></main>;
}

function LearningPage() {
  const { data = [], error, busy, setData } = useRequest('/learning', []); const [notice, setNotice] = useState(''); const [watching, setWatching] = useState(null);
  async function complete(enrollment, lesson) {
    try { const updated = await api(`/lessons/${lesson.id}/progress`, { method: 'POST', body: JSON.stringify({ completed: true }) }); setData((rows) => rows.map((row) => row.id === enrollment.id ? { ...row, progress: [...row.progress.filter((p) => p.lessonId !== lesson.id), updated], completedCount: row.progress.some((p) => p.lessonId === lesson.id && p.completed) ? row.completedCount : row.completedCount + 1 } : row)); setNotice('Lesson marked complete.'); }
    catch (reason) { setNotice(reason.message); }
  }
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow="Keep your practice going" title="My learning">Return to an enrolled course and track your progress.</PageIntro>{notice && <Notice tone="success">{notice}</Notice>}<DataError error={error} />{!data.length && <div className="empty-state"><p>You have no courses yet.</p><Link to="/learn" className="button button-clay">Explore courses</Link></div>}<div className="stack-list">{data.map((row) => <article className="learning-card" key={row.id}><div className="section-heading compact"><div><p className="eyebrow">{row.course.artForm.name} · {row.course.artisan.displayName}</p><h2>{row.course.title}</h2></div><strong>{row.completedCount}/{row.lessonCount} complete</strong></div><div className="progress-track"><span style={{ width: `${row.lessonCount ? (row.completedCount / row.lessonCount) * 100 : 0}%` }} /></div>{row.course.lessons.map((lesson) => { const done = row.progress.some((p) => p.lessonId === lesson.id && p.completed); const isWatching = watching === lesson.id; return <div key={lesson.id}><div className="watch-row"><div><strong>{done ? '✓ ' : ''}{lesson.title}</strong></div><div>{!done && <button className="small-button" onClick={() => complete(row, lesson)}>Mark complete</button>}<button className="text-button" onClick={() => setWatching(isWatching ? null : lesson.id)}>{isWatching ? 'Close video' : 'Watch lesson'}</button></div></div>{isWatching && <iframe className="video-frame" src={lesson.videoUrl} title={lesson.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />}</div>; })}</article>)}</div></main>;
}

function KitsPage() {
  const { data = [], error, busy } = useRequest('/kits', []); const { add } = useCart();
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow="Materials and starter kits" title="Tools for your next making day">Materials chosen and packed by artisans. Look for a course pairing to save 10%.</PageIntro><DataError error={error} /><div className="product-grid">{data.map((kit) => { const link = kit.courseKits?.[0]; return <article className="catalog-card" key={kit.id}><ArtMark slug={kit.artForm.slug} /><div className="card-body"><p className="eyebrow">{kit.artForm.name} · {kit.artisan.displayName}</p><h3>{kit.title}</h3><p>{kit.description}</p><p className="muted small">Includes: {kit.materials}</p><strong>{money(kit.price)}</strong>{link && <p className="discount-note">Pair with {link.course.title} for 10% off</p>}</div><button className="small-button" onClick={() => add({ key: `KIT-${kit.id}`, type: 'KIT', id: kit.id, title: kit.title, price: kit.price, artSlug: kit.artForm.slug })}>Add kit to cart</button></article>; })}</div></main>;
}

function AccountPage() {
  const { user, signIn, signUp } = useAuth(); const navigate = useNavigate(); const [mode, setMode] = useState('login'); const [form, setForm] = useState({ name: '', email: '', password: '', role: 'BUYER' }); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={user.role === 'ARTISAN' ? '/artisan' : user.role === 'ADMIN' ? '/admin' : '/learning'} replace />;
  async function submit(event) { event.preventDefault(); setError(''); setBusy(true); try { const nextUser = mode === 'login' ? await signIn({ email: form.email, password: form.password }) : await signUp(form); navigate(nextUser.role === 'ARTISAN' ? '/artisan' : '/learning'); } catch (reason) { setError(reason.message); } finally { setBusy(false); } }
  return <main className="page-wrap auth-wrap"><div className="auth-card"><p className="eyebrow">Your KalaSetu account</p><h1>{mode === 'login' ? 'Welcome back' : 'Join the circle'}</h1><p className="muted">Sign in to shop, learn, or share your work.</p><div className="tabs compact-tabs"><button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Sign in</button><button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Create account</button></div><form className="form-stack" onSubmit={submit}>{mode === 'register' && <><label>Your name<input required minLength="2" maxLength="80" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>I want to<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="BUYER">Buy and learn</option><option value="ARTISAN">Sell as an artisan</option></select></label></>}<label>Email<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Password<input type="password" required minLength="8" maxLength="100" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>{error && <Notice tone="error">{error}</Notice>}<button disabled={busy} className="button button-clay full-width">{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button></form>{mode === 'register' && <p className="muted tiny">Artisan accounts wait for review before listings can be published.</p>}</div></main>;
}

function SellerPage() {
  const { data, error, busy } = useRequest('/artisan/dashboard'); const [forms, setForms] = useState([]); const [message, setMessage] = useState(''); const [failure, setFailure] = useState(''); const [profileForm, setProfileForm] = useState(null); const [editingRejected, setEditingRejected] = useState(false); const [approvedDismissed, setApprovedDismissed] = useState(false); const [product, setProduct] = useState({ title: '', description: '', price: '', stock: 1, artFormId: '' }); const [productImage, setProductImage] = useState(null); const [kit, setKit] = useState({ title: '', description: '', materials: '', price: '', stock: 10, artFormId: '' }); const [course, setCourse] = useState({ title: '', description: '', price: '', artFormId: '', lessons: 'Getting started\nMake the first shapes\nFinishing touches' }); const [pair, setPair] = useState({ courseId: '', kitId: '' });
  useEffect(() => { api('/art-forms').then(setForms).catch(() => {}); }, []);
  useEffect(() => { if (data?.profile) setProfileForm({ displayName: data.profile.displayName, village: data.profile.village, region: data.profile.region, bio: data.profile.bio || '', story: data.profile.story, photoPath: data.profile.photoPath || '', artFormId: data.profile.artFormId || '' }); }, [data]);
  async function save(path, body, method = 'POST') { setMessage(''); setFailure(''); try { await api(path, { method, body: body instanceof FormData ? body : JSON.stringify(body) }); setMessage('Saved. Refresh this page to see your updated studio.'); window.location.reload(); } catch (reason) { setFailure(reason.message); } }
  if (busy) return <Loading />;
  if (error) return <main className="page-wrap"><DataError error={error} /></main>;
  const profile = data.profile;
  const status = profile.status;
  const step = status === 'APPROVED' ? 3 : status === 'REJECTED' ? 0 : profile.submittedAt ? 1 : 0;
  if (status !== 'APPROVED') return <main className="page-wrap"><PageIntro eyebrow="Seller studio" title={status === 'REJECTED' ? 'Update your artisan application' : 'Your artisan application'}>Your profile is the first step to selling on KalaSetu.</PageIntro><ReviewBanner profile={profile} onEdit={() => setEditingRejected(true)} /><ReviewStepper current={step} />{profile.submittedAt && !editingRejected && <ProfileSummary profile={profile} />}{profileForm && (!profile.submittedAt || (status === 'REJECTED' && editingRejected)) && <form className="form-stack content-panel profile-form" onSubmit={(e) => { e.preventDefault(); save('/artisan/profile', profileForm, 'PUT'); }}><h2>{status === 'REJECTED' ? 'Update and resubmit your profile' : 'Complete your artisan profile'}</h2><ProfileFields forms={forms} value={profileForm} onChange={setProfileForm} /><button className="button button-clay">{status === 'REJECTED' ? 'Resubmit profile' : 'Save profile for review'}</button></form>}{profile.submittedAt && status === 'PENDING' && <Notice>Your submitted details are read-only while our team reviews them.</Notice>}<div className="content-panel seller-locked"><h2>Start selling</h2><p className="muted">These tools unlock after your profile is approved.</p><div className="button-row"><button className="small-button" disabled title="Available after approval">Add product</button><button className="small-button" disabled title="Available after approval">Create course</button><button className="small-button" disabled title="Available after approval">Add kit</button></div></div></main>;
  return <main className="page-wrap"><PageIntro eyebrow="Seller studio" title={`Namaste, ${profile.displayName}`} >Manage your craft listings, orders and earnings.</PageIntro>{!approvedDismissed && <ReviewBanner profile={profile} onDismiss={() => setApprovedDismissed(true)} />}<ReviewStepper current={step} />{message && <Notice tone="success">{message}</Notice>}{failure && <Notice tone="error">{failure}</Notice>}<div className="dashboard-stats"><div><span>Available earnings</span><strong>{money(data.earnings)}</strong></div><div><span>Products</span><strong>{data.products.length}</strong></div><div><span>Paid order lines</span><strong>{data.orders.length}</strong></div></div>
    {profileForm && <form className="content-panel form-stack" onSubmit={(e) => { e.preventDefault(); save('/artisan/profile', profileForm, 'PUT'); }}><h2>Your public artisan story</h2><ProfileFields forms={forms} value={profileForm} onChange={setProfileForm} /><button className="button button-outline">Update story</button></form>}
    <section className="content-panel"><SectionHeading label="Your catalogue" title="Edit a product" />{data.products.map((item) => <details className="product-edit" key={item.id}><summary>{item.title} · {money(item.price)} · {item.stock} in stock</summary><EditProductForm item={item} onSave={(body, image) => save(`/products/${item.id}`, productPayload(body, image), 'PUT')} /></details>)}</section>
    <div className="seller-forms"><form className="content-panel form-stack" onSubmit={(e) => { e.preventDefault(); save('/products', productPayload(product, productImage)); }}><h2>Add a product</h2><label>Title<input required minLength="3" value={product.title} onChange={(e) => setProduct({ ...product, title: e.target.value })} /></label><label>Description<textarea required minLength="10" value={product.description} onChange={(e) => setProduct({ ...product, description: e.target.value })} /></label><div className="two-fields"><label>Price ₹<input type="number" min="1" required value={product.price} onChange={(e) => setProduct({ ...product, price: e.target.value })} /></label><label>Stock<input type="number" min="0" required value={product.stock} onChange={(e) => setProduct({ ...product, stock: e.target.value })} /></label></div><ArtSelect forms={forms} value={product.artFormId} onChange={(v) => setProduct({ ...product, artFormId: v })} /><ProductImageField file={productImage} onChange={setProductImage} required /><button className="button button-clay">Publish product</button></form>
    <form className="content-panel form-stack" onSubmit={(e) => { e.preventDefault(); save('/artisan/courses', { ...course, price: Number(course.price), artFormId: Number(course.artFormId), lessons: course.lessons.split('\n').filter(Boolean).map((title) => ({ title, videoUrl: 'https://www.youtube.com/embed/ScMzIvxBSi4' })) }); }}><h2>Create a course</h2><label>Course title<input required minLength="3" value={course.title} onChange={(e) => setCourse({ ...course, title: e.target.value })} /></label><label>Description<textarea required minLength="10" value={course.description} onChange={(e) => setCourse({ ...course, description: e.target.value })} /></label><div className="two-fields"><label>Price ₹<input type="number" min="1" required value={course.price} onChange={(e) => setCourse({ ...course, price: e.target.value })} /></label><ArtSelect forms={forms} value={course.artFormId} onChange={(v) => setCourse({ ...course, artFormId: v })} /></div><label>Three lesson titles (one per line)<textarea required value={course.lessons} onChange={(e) => setCourse({ ...course, lessons: e.target.value })} /></label><button className="button button-clay">Create course</button></form>
    <form className="content-panel form-stack" onSubmit={(e) => { e.preventDefault(); save('/artisan/kits', { ...kit, price: Number(kit.price), stock: Number(kit.stock), artFormId: Number(kit.artFormId) }); }}><h2>List a kit</h2><label>Kit title<input required minLength="3" value={kit.title} onChange={(e) => setKit({ ...kit, title: e.target.value })} /></label><label>Description<textarea required minLength="10" value={kit.description} onChange={(e) => setKit({ ...kit, description: e.target.value })} /></label><label>Materials included<textarea required value={kit.materials} onChange={(e) => setKit({ ...kit, materials: e.target.value })} /></label><div className="two-fields"><label>Price ₹<input type="number" min="1" required value={kit.price} onChange={(e) => setKit({ ...kit, price: e.target.value })} /></label><label>Stock<input type="number" min="0" value={kit.stock} onChange={(e) => setKit({ ...kit, stock: e.target.value })} /></label></div><ArtSelect forms={forms} value={kit.artFormId} onChange={(v) => setKit({ ...kit, artFormId: v })} /><button className="button button-clay">List materials kit</button></form></div>
    {data.courses.length > 0 && data.kits.length > 0 && <form className="content-panel form-stack bundle-form" onSubmit={(e) => { e.preventDefault(); save(`/artisan/courses/${pair.courseId}/kits/${pair.kitId}`, { discount: 0.10 }); }}><h2>Pair a course and kit</h2><p className="muted small">Offer learners a 10% discount when they buy both together.</p><div className="two-fields"><label>Course<select required value={pair.courseId} onChange={(e) => setPair({ ...pair, courseId: e.target.value })}><option value="">Select course</option>{data.courses.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label><label>Kit<select required value={pair.kitId} onChange={(e) => setPair({ ...pair, kitId: e.target.value })}><option value="">Select kit</option>{data.kits.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label></div><button className="button button-outline">Save 10% bundle</button></form>}
    <section className="seller-orders"><SectionHeading label="Fulfilment" title="Orders and earnings" />{data.orders.map((item) => <div key={item.id} className="watch-row"><div><strong>{item.titleSnapshot}</strong><p className="muted small">Order #{item.order.id} · {item.order.user.name} · {item.order.status.toLowerCase()}</p></div><div><strong>{money(item.artisanEarning)}</strong>{item.productId || item.kitId ? <button className="text-button" onClick={() => save(`/artisan/orders/${item.order.id}/status`, { status: item.order.status === 'PLACED' ? 'SHIPPED' : 'DELIVERED' }, 'PATCH')}>Mark {item.order.status === 'PLACED' ? 'shipped' : 'delivered'}</button> : null}</div></div>)}</section>
  </main>;
}

function ProfileFields({ forms, value, onChange }) { return <><label>Display name<input required minLength="2" maxLength="100" value={value.displayName} onChange={(e) => onChange({ ...value, displayName: e.target.value })} /></label><div className="two-fields"><label>Village<input required value={value.village} onChange={(e) => onChange({ ...value, village: e.target.value })} /></label><label>State / region<input required value={value.region} onChange={(e) => onChange({ ...value, region: e.target.value })} /></label></div><ArtSelect forms={forms} value={value.artFormId} onChange={(artFormId) => onChange({ ...value, artFormId })} /><label>Short bio<textarea minLength="10" maxLength="500" required value={value.bio} onChange={(e) => onChange({ ...value, bio: e.target.value })} /></label><label>Artisan story<textarea minLength="20" maxLength="2000" required value={value.story} onChange={(e) => onChange({ ...value, story: e.target.value })} /></label><label>Profile photo path (optional)<input maxLength="500" placeholder="/uploads/your-photo.jpg" value={value.photoPath} onChange={(e) => onChange({ ...value, photoPath: e.target.value })} /></label></>; }
function ProfileSummary({ profile }) { const src = profile.photoPath?.startsWith('http') ? profile.photoPath : profile.photoPath ? `http://localhost:4000${profile.photoPath}` : ''; return <section className="profile-summary"><div className="profile-avatar">{src ? <img src={src} loading="lazy" alt={`${profile.displayName}, artisan`} onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : <span aria-hidden="true">✿</span>}</div><div><p className="eyebrow">Submitted profile</p><h2>{profile.displayName}</h2><p className="muted">{profile.village}, {profile.region} · {profile.artForm?.name || 'Art form not selected'}</p><h3>Bio</h3><p>{profile.bio || 'No bio supplied.'}</p><h3>Story</h3><p>{profile.story}</p><p className="muted small">Submitted {new Date(profile.submittedAt).toLocaleDateString()}</p></div></section>; }
function ReviewBanner({ profile, onDismiss, onEdit }) { if (profile.status === 'PENDING' && !profile.submittedAt) return <div className="review-banner review-pending"><span aria-hidden="true">✎</span><p>Complete your artisan profile and save it to submit it for review.</p></div>; if (profile.status === 'PENDING') return <div className="review-banner review-pending"><span aria-hidden="true">🕒</span><p>Your profile is under review. Our team usually approves within 2 to 3 days. You'll be able to list products and courses once approved.</p></div>; if (profile.status === 'REJECTED') return <div className="review-banner review-rejected"><span aria-hidden="true">!</span><div><strong>Your profile needs an update.</strong><p>Admin's reason: {profile.rejectionReason || 'Please review and update your profile.'}</p><button className="text-button" onClick={onEdit}>Edit and resubmit</button></div></div>; return <div className="review-banner review-approved"><span aria-hidden="true">✓</span><p>Your profile is approved. You can now list products, courses and kits.</p><button className="banner-dismiss" aria-label="Dismiss approval message" onClick={onDismiss}>×</button></div>; }
function ReviewStepper({ current }) { const steps = ['Profile submitted', 'Under review', 'Approved', 'Start selling']; return <ol className="review-stepper">{steps.map((label, index) => <li className={index < current ? 'complete' : index === current ? 'current' : ''} aria-current={index === current ? 'step' : undefined} key={label}><span>{index < current ? '✓' : index + 1}</span><strong>{label}</strong></li>)}</ol>; }
function ProductImageField({ file, onChange, currentPath = '', required = false }) {
  const [preview, setPreview] = useState(currentPath);
  useEffect(() => {
    if (!file) { setPreview(currentPath); return undefined; }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file, currentPath]);

  return <div className="product-image-field">
    <label>Product image <span className="muted small">(JPG, PNG or WebP, up to 5 MB)</span>
      <input type="file" accept="image/jpeg,image/png,image/webp" required={required && !currentPath} onChange={(event) => onChange(event.target.files?.[0] || null)} />
    </label>
    {preview && <img className="product-image-preview" src={preview} alt="Preview of the product image" />}
  </div>;
}

function EditProductForm({ item, onSave }) {
  const [form, setForm] = useState({ title: item.title, description: item.description, price: item.price, stock: item.stock });
  const [image, setImage] = useState(null);
  return <form className="form-stack edit-form" onSubmit={(e) => { e.preventDefault(); onSave(form, image); }}>
    <label>Title<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
    <label>Description<textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
    <div className="two-fields"><label>Price ₹<input type="number" min="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label><label>Stock<input type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label></div>
    <ProductImageField file={image} onChange={setImage} currentPath={item.imagePaths?.split(',')[0] || ''} />
    <button className="small-button">Save product</button>
  </form>;
}
function ArtSelect({ forms, value, onChange }) { return <label>Art form<select required value={value} onChange={(e) => onChange(e.target.value)}><option value="">Choose a tradition</option>{forms.map((form) => <option key={form.id} value={form.id}>{form.name}</option>)}</select></label>; }

function AdminPage() {
  const pending = useRequest('/admin/artisans/pending', []); const orders = useRequest('/admin/orders', []); const [reasons, setReasons] = useState({}); const [message, setMessage] = useState(''); const [messageError, setMessageError] = useState(false);
  async function decide(id, approved, rejectionReason = '') { setMessage(''); setMessageError(false); try { await api(`/admin/artisans/${id}/approve`, { method: 'POST', body: JSON.stringify({ approved, rejectionReason }) }); pending.setData((rows) => rows.filter((row) => row.id !== id)); setMessage(approved ? 'Artisan profile approved.' : 'Artisan profile rejected. The reason was sent with the profile.'); } catch (reason) { setMessage(reason.message); setMessageError(true); } }
  return <main className="page-wrap"><PageIntro eyebrow="KalaSetu administration" title="Community review">Review the submitted profile before approving an artisan.</PageIntro>{message && <Notice tone={messageError ? 'error' : 'success'}>{message}</Notice>}<section className="content-panel"><SectionHeading label="Review" title="Pending artisans" />{pending.error && <DataError error={pending.error} />}{!pending.busy && !pending.data.length && <p className="muted">No applications are waiting.</p>}{pending.data.map((artisan) => <article className="admin-applicant" key={artisan.id}><ProfileSummary profile={artisan} /><p className="muted small">Account: {artisan.user.name} · {artisan.user.email}</p><div className="button-row"><button className="small-button" onClick={() => decide(artisan.id, true)}>Approve</button></div><form className="reject-form" onSubmit={(event) => { event.preventDefault(); decide(artisan.id, false, reasons[artisan.id]); }}><label>Reason for rejection<textarea required minLength="8" maxLength="1000" value={reasons[artisan.id] || ''} onChange={(event) => setReasons({ ...reasons, [artisan.id]: event.target.value })} placeholder="Explain what the artisan should update." /></label><button className="small-button button-muted">Reject application</button></form></article>)}</section><section className="content-panel"><SectionHeading label="Marketplace" title="All orders" />{orders.error && <DataError error={orders.error} />}{orders.data.map((order) => <div key={order.id} className="watch-row"><div><strong>Order #{order.id} · {order.user.name}</strong><p className="muted small">{order.items.map((item) => item.titleSnapshot).join(', ')} · {order.status.toLowerCase()} · {order.paymentStatus.toLowerCase()}</p></div><strong>{money(order.total)}</strong></div>)}</section></main>;
}

function NotFound() { return <main className="page-wrap empty-state"><p className="eyebrow">404</p><h1>We could not find that page.</h1><Link className="button button-clay" to="/">Return home</Link></main>; }

export default App;
