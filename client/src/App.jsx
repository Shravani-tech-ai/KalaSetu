import { createContext, lazy, Suspense, useContext, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api, money } from './services/api';
import { labels } from './i18n/labels';

const CartContext = createContext(null);
const LanguageContext = createContext('en');
const useCart = () => useContext(CartContext);
const artGlyphs = { madhubani: '✿', warli: '◉', pattachitra: '❋', bidri: '✧' };
const artColors = { madhubani: 'from-orange-100 to-rose-200', warli: 'from-amber-100 to-stone-300', pattachitra: 'from-red-100 to-yellow-200', bidri: 'from-slate-200 to-indigo-200' };
const artVideos = {
  madhubani: { id: 'poMQGbiyR1c', title: 'Madhubani Painting for Beginners: Step-by-Step Tutorial' },
  warli: { id: 'lYDtAqcP9IY', title: 'Warli Painting on Canvas: Beginner-Friendly Tutorial' },
  pattachitra: { id: 'L1FvM9J74TM', title: 'The Hands Behind Jagannath: Pattachitra and the Artisans of Puri' },
  bidri: { id: 'GhSWqu-UZxg', title: 'How Bidriware Is Made: Silver Inlay and Bidar Fort Soil' },
};

// Keep portal-only pages out of the public app's initial JavaScript bundle.
const lazyArtisanPage = (name) => lazy(() => import('./pages/ArtisanPortalPages.jsx').then((pages) => ({ default: pages[name] })));
const ArtisanDashboardPage = lazyArtisanPage('DashboardPage');
const ArtisanProfilePage = lazyArtisanPage('ProfilePage');
const ArtisanProductsPage = lazyArtisanPage('ProductsPage');
const ArtisanCoursesPage = lazyArtisanPage('CoursesPage');
const ArtisanStudentsPage = lazyArtisanPage('StudentsPage');
const ArtisanSuggestPage = lazyArtisanPage('SuggestPage');
const ArtisanCourseStudentsPage = lazyArtisanPage('CourseStudentsPage');
const ArtisanProductNewPage = lazyArtisanPage('ProductNewPage');
const ArtisanProductEditPage = lazyArtisanPage('ProductEditPage');
const ArtisanCourseNewPage = lazyArtisanPage('CourseNewPage');
const ArtisanCourseEditPage = lazyArtisanPage('CourseEditPage');
const ArtisanKitsPage = lazyArtisanPage('KitsPage');
const ArtisanKitNewPage = lazyArtisanPage('KitNewPage');
const ArtisanKitEditPage = lazyArtisanPage('KitEditPage');
const ArtisanOrdersPage = lazyArtisanPage('OrdersPage');
const ArtisanOrderDetailPage = lazyArtisanPage('OrderDetailPage');
const ArtisanEarningsPage = lazyArtisanPage('EarningsPage');
const ArtisanNotFoundPage = lazyArtisanPage('NotFoundPage');

function ArtMark({ slug = 'madhubani', large = false }) {
  return <div className={`art-mark bg-gradient-to-br ${artColors[slug] || artColors.madhubani} ${large ? 'h-52 text-8xl' : 'h-36 text-6xl'}`}><span>{artGlyphs[slug] || '✿'}</span></div>;
}

function ArtProcessVideo({ form }) {
  const legacy = artVideos[form.slug];
  const videoUrl = form.videoUrl || (legacy ? `https://www.youtube.com/watch?v=${legacy.id}` : '');
  if (!videoUrl) return null;
  const youtubeId = videoUrl.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=))([\w-]{6,})/)?.[1];
  const embedUrl = youtubeId ? `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=1&playsinline=1&rel=0` : `http://localhost:4000${videoUrl}`;
  const title = legacy?.title || `How ${form.name} is made`;
  return <section className="art-process-video" aria-label={`${form.name} making video`}>
    <div className="section-heading"><div><p className="eyebrow">Watch the craft</p><h2>{title}</h2></div><a className="text-link" href={youtubeId ? videoUrl : embedUrl} target="_blank" rel="noreferrer">Open video ↗</a></div>
    {youtubeId ? <div className="video-frame"><iframe key={form.slug} src={embedUrl} title={title} loading="eager" allow="autoplay; encrypted-media; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div> : <video className="lesson-video" src={embedUrl} autoPlay muted playsInline controls />}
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
function lessonEmbedUrl(lesson) {
  if (lesson.videoType === 'VIMEO') { const id = lesson.videoUrl.match(/\d+/)?.[0]; return id ? `https://player.vimeo.com/video/${id}` : ''; }
  if (lesson.videoType === 'UPLOAD') return `http://localhost:4000${lesson.videoUrl}`;
  if (lesson.videoUrl.includes('youtu.be/')) return `https://www.youtube-nocookie.com/embed/${lesson.videoUrl.split('youtu.be/')[1].split(/[?&]/)[0]}`;
  return lesson.videoUrl.replace('watch?v=', 'embed/');
}

function App() {
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('kalasetu-cart')) || []; } catch { return []; } });
  const [language, setLanguage] = useState(() => localStorage.getItem('kalasetu-language') === 'hi' ? 'hi' : 'en');
  useEffect(() => localStorage.setItem('kalasetu-cart', JSON.stringify(cart)), [cart]);
  useEffect(() => { localStorage.setItem('kalasetu-language', language); document.documentElement.lang = language; }, [language]);
  const cartApi = useMemo(() => ({ cart, setCart, add(item) { setCart((old) => { const found = old.find((row) => row.key === item.key); return found ? old.map((row) => row.key === item.key ? { ...row, quantity: row.quantity + 1 } : row) : [...old, { ...item, quantity: 1 }]; }); }, remove(key) { setCart((old) => old.filter((row) => row.key !== key)); } }), [cart]);
  return <AuthProvider><LanguageContext.Provider value={language}><CartContext.Provider value={cartApi}><Shell language={language} setLanguage={setLanguage} /><Routes>
    <Route path="/" element={<Home />} /><Route path="/discover" element={<ArtFormsPage />} /><Route path="/art-forms/:slug" element={<ArtFormPage />} />
    <Route path="/shop" element={<ShopPage />} /><Route path="/products/:id" element={<ProductPage />} /><Route path="/artisans/:id" element={<ArtisanPage />} />
    <Route path="/cart" element={<RoleRoute roles={['BUYER']}><CartPage /></RoleRoute>} /><Route path="/orders" element={<RoleRoute roles={['BUYER']}><OrdersPage /></RoleRoute>} />
    <Route path="/learn" element={<CoursesPage />} /><Route path="/courses/:id" element={<CoursePage />} /><Route path="/learning" element={<RoleRoute roles={['BUYER']}><LearningPage /></RoleRoute>} />
    <Route path="/materials" element={<KitsPage />} />
    <Route path="/artisan" element={<RoleRoute roles={['ARTISAN']}><ArtisanLayout /></RoleRoute>}>
      <Route index element={<Navigate to="dashboard" replace />} />
      <Route path="dashboard" element={<LazyArtisanPage Page={ArtisanDashboardPage} />} />
      <Route path="profile" element={<LazyArtisanPage Page={ArtisanProfilePage} />} />
      <Route path="products" element={<LazyArtisanPage Page={ArtisanProductsPage} />} />
      <Route path="products/new" element={<LazyArtisanPage Page={ArtisanProductNewPage} />} />
      <Route path="products/:id/edit" element={<LazyArtisanPage Page={ArtisanProductEditPage} />} />
      <Route path="courses" element={<LazyArtisanPage Page={ArtisanCoursesPage} />} />
      <Route path="courses/new" element={<LazyArtisanPage Page={ArtisanCourseNewPage} />} />
      <Route path="courses/:id/edit" element={<LazyArtisanPage Page={ArtisanCourseEditPage} />} />
      <Route path="courses/:courseId/students" element={<LazyArtisanPage Page={ArtisanCourseStudentsPage} />} />
      <Route path="kits" element={<LazyArtisanPage Page={ArtisanKitsPage} />} />
      <Route path="kits/new" element={<LazyArtisanPage Page={ArtisanKitNewPage} />} />
      <Route path="kits/:id/edit" element={<LazyArtisanPage Page={ArtisanKitEditPage} />} />
      <Route path="orders" element={<LazyArtisanPage Page={ArtisanOrdersPage} />} />
      <Route path="orders/:id" element={<LazyArtisanPage Page={ArtisanOrderDetailPage} />} />
      <Route path="students" element={<LazyArtisanPage Page={ArtisanStudentsPage} />} />
      <Route path="suggest-art-form" element={<LazyArtisanPage Page={ArtisanSuggestPage} />} />
      <Route path="earnings" element={<LazyArtisanPage Page={ArtisanEarningsPage} />} />
      <Route path="*" element={<LazyArtisanPage Page={ArtisanNotFoundPage} />} />
    </Route>
    <Route path="/admin" element={<RoleRoute roles={['ADMIN']}><AdminLayout /></RoleRoute>}>
      <Route index element={<Navigate to="dashboard" replace />} />
      <Route path="dashboard" element={<AdminPage />} />
      <Route path="artisans" element={<AdminPage />} />
      <Route path="art-forms" element={<AdminArtFormsPage />} />
      <Route path="orders" element={<AdminPage />} />
      <Route path="courses" element={<PortalPlaceholder title="Course moderation" detail="Course moderation tools will be added in a later phase." />} />
      <Route path="users" element={<PortalPlaceholder title="Users" detail="User administration tools will be added in a later phase." />} />
    </Route>
    <Route path="/account" element={<AccountPage />} /><Route path="*" element={<NotFound />} />
  </Routes><SiteFooter /></CartContext.Provider></LanguageContext.Provider></AuthProvider>;
}

function Shell({ language, setLanguage }) {
  const { user, signOut } = useAuth(); const { cart } = useCart(); const t = labels[language]; const location = useLocation();
  const portalUser = user?.role === 'ARTISAN' || user?.role === 'ADMIN';
  return <header className="site-header"><div className="nav-wrap">
    <Link to="/" className="brand"><span className="brand-symbol">✿</span>KalaSetu</Link>
    <nav className="main-nav"><Link to="/discover">{t.discover}</Link><Link to="/shop">{t.shop}</Link><Link to="/learn">{t.learn}</Link><Link to="/materials">{t.materials}</Link></nav>
    <div className="nav-actions"><button type="button" className="language-toggle" aria-label={language === 'en' ? t.switchToHindi : t.switchToEnglish} aria-pressed={language === 'hi'} onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}>{language === 'en' ? 'हिंदी' : 'English'}</button>{!portalUser && <Link className="cart-link" to="/cart">{t.cart}<span>{cart.reduce((n, row) => n + row.quantity, 0)}</span></Link>}{user ? <><Link className="user-chip" to={user.role === 'ARTISAN' ? '/artisan/dashboard' : user.role === 'ADMIN' ? '/admin/dashboard' : '/learning'}>{user.name.split(' ')[0]}</Link><button className="plain-button" onClick={signOut}>{t.signOut}</button></> : <Link to="/account" className="sign-in-link">{t.signIn}</Link>}</div>
  </div><div className="mobile-nav"><Link to="/discover">{t.discover}</Link><Link to="/shop">{t.shop}</Link><Link to="/learn">{t.learn}</Link><Link to="/materials">{t.materials}</Link></div>{portalUser && !location.pathname.startsWith(user.role === 'ARTISAN' ? '/artisan' : '/admin') && <div className="preview-banner">Preview mode. <Link to={user.role === 'ARTISAN' ? '/artisan/dashboard' : '/admin/dashboard'}>Back to portal →</Link></div>}</header>;
}

function homeForRole(role) { return role === 'ARTISAN' ? '/artisan/dashboard' : role === 'ADMIN' ? '/admin/dashboard' : '/'; }
function RoleRoute({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/account" replace />;
  if (!roles.includes(user.role)) return <main className="page-wrap empty-state"><p className="eyebrow">403 · Access denied</p><h1>This page is not available for your account.</h1><p className="muted">Sign in with an account that has access, or return to your KalaSetu home.</p><Link className="button button-clay" to={homeForRole(user.role)}>Continue</Link></main>;
  return children;
}

function LazyArtisanPage({ Page, ...props }) { return <Suspense fallback={<main className="page-wrap"><div className="loading-card">Loading artisan page…</div></main>}><Page {...props} /></Suspense>; }
function PortalLayout({ title, links, banner }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const t = labels[useContext(LanguageContext)];
  return <div className="portal-layout">
    <div className="portal-topbar"><button type="button" className="portal-menu-button" aria-label={menuOpen ? t.closeMenu : t.workspaceMenu} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? '✕' : '☰'}</button><div><p className="eyebrow">{t.workspace}</p><strong>{title}</strong></div><Link to="/" className="text-link">{t.viewPublicSite} ↗</Link></div>
    {menuOpen && <button type="button" className="portal-drawer-backdrop" aria-label={t.closeMenu} onClick={() => setMenuOpen(false)} />}
    <aside className={`portal-sidebar${menuOpen ? ' is-open' : ''}`}><p className="eyebrow">{title}</p>{links.map(([label, path]) => <NavLink key={path} to={path} end={path.endsWith('/dashboard')} onClick={() => setMenuOpen(false)}>{label}</NavLink>)}</aside>
    <div className="portal-content">{banner}<Outlet /></div>
  </div>;
}
function ArtisanLayout() {
  const t = labels[useContext(LanguageContext)];
  const links = [[t.dashboard,'/artisan/dashboard'],[t.myProfile,'/artisan/profile'],[t.myProducts,'/artisan/products'],[t.myCourses,'/artisan/courses'],[t.myKits,'/artisan/kits'],[t.orders,'/artisan/orders'],[t.students,'/artisan/students'],[t.earnings,'/artisan/earnings'],[t.suggestArtForm,'/artisan/suggest-art-form']];
  const { pathname } = useLocation(); const { data } = useRequest(`/artisan/dashboard?route=${encodeURIComponent(pathname)}`); const [dismissed, setDismissed] = useState(false);
  const profile = data?.profile; const needsReview = profile && ['PENDING','REJECTED'].includes(profile.status); const showApproved = profile?.status === 'APPROVED' && pathname === '/artisan/dashboard' && !dismissed;
  const banner = (needsReview || showApproved) ? <div className={`artisan-status-banner ${profile.status.toLowerCase()}`}><span>{profile.status === 'PENDING' ? 'Your artisan profile is under review.' : profile.status === 'REJECTED' ? `Your application needs an update. ${profile.rejectionReason || ''}` : 'Your artisan profile is approved.'}</span>{showApproved && <button type="button" className="text-button" onClick={() => setDismissed(true)}>Dismiss</button>}</div> : null;
  return <PortalLayout title={t.artisanPortal} links={links} banner={banner} />;
}
function AdminLayout() { const t = labels[useContext(LanguageContext)]; const links = [[t.dashboard,'/admin/dashboard'],[t.artisanApprovals,'/admin/artisans'],[t.artForms,'/admin/art-forms'],[t.orders,'/admin/orders'],[t.courseModeration,'/admin/courses'],[t.users,'/admin/users']]; return <PortalLayout title={t.adminPortal} links={links} />; }
function PortalPlaceholder({ title, detail }) { return <main className="page-wrap"><div className="empty-state"><p className="eyebrow">KalaSetu portal</p><h1>{title}</h1><p className="muted">{detail}</p></div></main>; }

const emptyCourse = { title: '', description: '', price: '', artFormId: '', level: 'Beginner', language: 'English', estimatedMinutes: 0, whatYouWillLearn: '', requirements: '' };
function isCourseReady(course) { return Boolean(course.thumbnailUrl && Number(course.price) > 0 && course.lessons?.length >= 3 && course.lessons.every((lesson) => lesson.title?.trim() && lesson.videoUrl?.trim())); }
function CourseManagerPage() {
  const [reload, setReload] = useState(0); const { data, error, busy } = useRequest(`/artisan/dashboard?refresh=${reload}`);
  const [forms, setForms] = useState([]); const [kits, setKits] = useState([]); const [editing, setEditing] = useState(null); const [course, setCourse] = useState(emptyCourse); const [lessons, setLessons] = useState([]); const [step, setStep] = useState(1); const [thumbnail, setThumbnail] = useState(null); const [kitId, setKitId] = useState(''); const [message, setMessage] = useState(''); const [failure, setFailure] = useState(''); const [saving, setSaving] = useState(false);
  useEffect(() => { api('/art-forms').then(setForms).catch(() => {}); }, []);
  useEffect(() => { if (data) setKits(data.kits || []); }, [data]);
  async function refresh() { setReload((value) => value + 1); }
  function startNew() { setEditing(null); setCourse(emptyCourse); setLessons([]); setThumbnail(null); setStep(1); setMessage(''); setFailure(''); }
  function editCourse(row) { setEditing(row.id); setCourse({ title: row.title, description: row.description, price: row.price, artFormId: String(row.artFormId), level: row.level || 'Beginner', language: row.language || 'English', estimatedMinutes: row.estimatedMinutes || 0, whatYouWillLearn: row.whatYouWillLearn || '', requirements: row.requirements || '' }); setLessons(row.lessons || []); setThumbnail(null); setStep(1); setFailure(''); }
  async function saveDetails(event) {
    event.preventDefault(); setSaving(true); setFailure(''); setMessage('');
    try {
      let id = editing;
      const payload = { ...course, price: Number(course.price), artFormId: Number(course.artFormId), estimatedMinutes: Number(course.estimatedMinutes) };
      if (id) await api(`/artisan/courses/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else { const created = await api('/artisan/courses', { method: 'POST', body: JSON.stringify(payload) }); id = created.id; setEditing(id); }
      if (thumbnail) { const body = new FormData(); body.append('image', thumbnail); await api(`/artisan/courses/${id}/thumbnail`, { method: 'POST', body }); }
      setMessage('Course details saved as a draft. Add lessons and videos next.'); setStep(2); await refresh();
    } catch (reason) { setFailure(reason.message); } finally { setSaving(false); }
  }
  async function addLesson() {
    try { const row = await api(`/artisan/courses/${editing}/lessons`, { method: 'POST', body: JSON.stringify({ title: `Lesson ${lessons.length + 1}` }) }); setLessons((old) => [...old, row]); }
    catch (reason) { setFailure(reason.message); }
  }
  function changeLesson(id, key, value) { setLessons((old) => old.map((lesson) => lesson.id === id ? { ...lesson, [key]: value } : lesson)); }
  async function saveLesson(lesson) {
    try { const updated = await api(`/artisan/courses/${editing}/lessons/${lesson.id}`, { method: 'PUT', body: JSON.stringify(lesson) }); setLessons((old) => old.map((row) => row.id === updated.id ? updated : row)); setMessage('Lesson saved.'); }
    catch (reason) { setFailure(reason.message); }
  }
  async function uploadVideo(lesson, file) {
    if (!file) return;
    const body = new FormData(); body.append('video', file); setFailure('');
    try { const updated = await api(`/artisan/courses/${editing}/lessons/${lesson.id}/video`, { method: 'POST', body }); setLessons((old) => old.map((row) => row.id === updated.id ? updated : row)); setMessage('Video uploaded.'); }
    catch (reason) { setFailure(reason.message); }
  }
  async function removeLesson(id) {
    if (!window.confirm('Delete this lesson? Learners can be affected by lesson changes.')) return;
    try { await api(`/artisan/courses/${editing}/lessons/${id}`, { method: 'DELETE' }); setLessons((old) => old.filter((row) => row.id !== id)); }
    catch (reason) { setFailure(reason.message); }
  }
  async function moveLesson(source, target) {
    const rows = [...lessons]; const from = rows.findIndex((row) => row.id === source); const to = rows.findIndex((row) => row.id === target);
    if (from < 0 || to < 0 || from === to) return;
    const [row] = rows.splice(from, 1); rows.splice(to, 0, row); setLessons(rows);
    try { await api(`/artisan/courses/${editing}/reorder`, { method: 'PUT', body: JSON.stringify({ lessonIds: rows.map((item) => item.id) }) }); }
    catch (reason) { setFailure(reason.message); }
  }
  async function setStatus(id, status) {
    try { await api(`/artisan/courses/${id}/${status === 'PUBLISHED' ? 'publish' : 'status'}`, { method: 'POST', ...(status === 'PUBLISHED' ? {} : { body: JSON.stringify({ status }) }) }); setMessage(`Course ${status.toLowerCase()}.`); await refresh(); }
    catch (reason) { setFailure(reason.message); }
  }
  async function deleteCourse(row) {
    if (!window.confirm(`Delete “${row.title}”? This cannot be undone.`)) return;
    try { await api(`/artisan/courses/${row.id}`, { method: 'DELETE' }); setMessage('Course deleted.'); await refresh(); }
    catch (reason) { setFailure(reason.message); }
  }
  async function linkKit() {
    if (!editing || !kitId) return;
    try { await api(`/artisan/courses/${editing}/kits/${kitId}`, { method: 'POST', body: JSON.stringify({ discount: 0.1 }) }); setMessage('Course and kit linked with a 10% bundle discount.'); await refresh(); }
    catch (reason) { setFailure(reason.message); }
  }
  const selectedCourse = (data?.courses || []).find((row) => row.id === editing);
  const canPublish = isCourseReady({ ...course, thumbnailUrl: selectedCourse?.thumbnailUrl, lessons });
  if (busy) return <Loading />;
  if (error) return <main className="page-wrap"><DataError error={error} /></main>;
  return <main className="page-wrap course-manager"><PageIntro eyebrow="Artisan portal" title="My courses">Build short video courses, manage publishing and follow learner progress.</PageIntro>{message && <Notice tone="success">{message}</Notice>}{failure && <Notice tone="error">{failure}</Notice>}
    {!editing && <><div className="section-heading"><div><p className="eyebrow">Your studio</p><h2>Course catalogue</h2></div><button className="button button-clay" onClick={startNew}>Create a course</button></div><div className="stack-list">{(data.courses || []).map((row) => <article className="content-panel course-admin-card" key={`${row.id}-${reload}`}><div className="course-admin-thumb"><ArtworkImage src={row.thumbnailUrl || row.coverPath} alt={`${row.title} course`} slug={row.artForm?.slug} /></div><div className="course-admin-info"><div className="section-heading compact"><div><p className="eyebrow">{row.artForm?.name} · {row.lessons?.length || 0} lessons</p><h2>{row.title}</h2></div><span className={`status-pill status-${(row.status || 'DRAFT').toLowerCase()}`}>{row.status || 'DRAFT'}</span></div><p>{row.level} · {row.language} · {money(row.price)}</p><p className="muted small">Students: {row.enrollments?.length || 0} · Earnings: {money(row.orderItems?.reduce((sum, item) => sum + item.artisanEarning, 0) || 0)} · Rating: —</p><div className="button-row"><button className="small-button" onClick={() => editCourse(row)}>Edit</button>{row.status === 'PUBLISHED' ? <button className="small-button button-muted" onClick={() => setStatus(row.id, 'DRAFT')}>Unpublish</button> : <button className="small-button" onClick={() => setStatus(row.id, 'PUBLISHED')}>Publish</button>}<button className="text-button" onClick={() => setStatus(row.id, 'ARCHIVED')}>Archive</button><Link className="text-link" to={`/artisan/courses/${row.id}/students`}>Students</Link>{row.status === 'PUBLISHED' && <Link className="text-link" target="_blank" to={`/courses/${row.id}`}>Preview ↗</Link>}{!row.enrollments?.length && <button className="text-button" onClick={() => deleteCourse(row)}>Delete</button>}</div></div></article>)}</div></>}
    {editing && <><div className="section-heading"><div><p className="eyebrow">{step === 1 ? 'Step 1 of 2 · Details' : 'Step 2 of 2 · Lessons'}</p><h2>{course.title || 'New course draft'}</h2></div><button className="text-button" onClick={startNew}>Back to courses</button></div>
      {selectedCourse?.enrollments?.length > 0 && <Notice>Current learners are enrolled. Updates will be visible to them; lesson deletion is disabled while enrollments exist.</Notice>}
      {step === 1 && <form className="content-panel form-stack course-builder-details" onSubmit={saveDetails}><label>Course title<input required minLength="3" maxLength="140" value={course.title} onChange={(e) => setCourse({ ...course, title: e.target.value })} /></label><label>Description<textarea required minLength="10" maxLength="2000" value={course.description} onChange={(e) => setCourse({ ...course, description: e.target.value })} /></label><div className="two-fields"><label>Level<select value={course.level} onChange={(e) => setCourse({ ...course, level: e.target.value })}>{['Beginner','Intermediate','Advanced'].map((value) => <option key={value}>{value}</option>)}</select></label><label>Language<input required value={course.language} onChange={(e) => setCourse({ ...course, language: e.target.value })} /></label></div><div className="two-fields"><label>Price ₹<input required type="number" min="1" value={course.price} onChange={(e) => setCourse({ ...course, price: e.target.value })} /></label><ArtSelect forms={forms} value={course.artFormId} onChange={(value) => setCourse({ ...course, artFormId: value })} /></div><label>Estimated minutes<input type="number" min="0" value={course.estimatedMinutes} onChange={(e) => setCourse({ ...course, estimatedMinutes: e.target.value })} /></label><label>What learners will learn <span className="muted small">One item per line</span><textarea value={course.whatYouWillLearn} onChange={(e) => setCourse({ ...course, whatYouWillLearn: e.target.value })} /></label><label>Requirements<textarea value={course.requirements} onChange={(e) => setCourse({ ...course, requirements: e.target.value })} /></label><label>Course thumbnail (JPG, PNG or WebP, up to 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setThumbnail(e.target.files?.[0] || null)} /></label>{editing && <p className="muted small">Current thumbnail: {selectedCourse?.thumbnailUrl || 'Not uploaded yet.'}</p>}<div className="button-row"><button disabled={saving} className="button button-clay">{saving ? 'Saving…' : 'Save details and continue'}</button><button type="button" disabled={!editing} className="text-button" onClick={() => setStep(2)}>Continue to lessons →</button></div></form>}
      {step === 2 && <section className="content-panel course-lessons-builder"><div className="section-heading"><div><h2>Lessons</h2><p className="muted small">Drag lessons to reorder. Upload an MP4 (up to 100 MB) or paste a YouTube/Vimeo link.</p></div><button className="small-button" onClick={addLesson}>Add lesson</button></div>{!lessons.length && <Notice>Add at least three lessons. Save course details first if this is a new course.</Notice>}{lessons.map((lesson) => <LessonBuilderCard key={lesson.id} lesson={lesson} onChange={changeLesson} onSave={saveLesson} onUpload={uploadVideo} onDelete={removeLesson} onMove={moveLesson} />)}<div className="form-stack"><h3>Materials needed (optional)</h3><div className="button-row"><select value={kitId} onChange={(e) => setKitId(e.target.value)}><option value="">Choose one of your kits</option>{kits.map((kit) => <option key={kit.id} value={kit.id}>{kit.title}</option>)}</select><button className="small-button" onClick={linkKit}>Link kit · 10% bundle discount</button></div><p className="muted small">Publishing requires at least 3 lessons with videos, a thumbnail and a price.</p></div><div className="button-row"><button className="button button-outline" onClick={() => setStep(1)}>← Course details</button><button disabled={!canPublish} className="button button-clay" onClick={() => setStatus(editing, 'PUBLISHED')}>Publish course</button></div></section>}
    </>}
  </main>;
}

function LessonBuilderCard({ lesson, onChange, onSave, onUpload, onDelete, onMove }) {
  const preview = lesson.videoType === 'UPLOAD' ? lesson.videoUrl : lesson.videoType === 'VIMEO' ? `https://player.vimeo.com/video/${lesson.videoUrl.match(/\d+/)?.[0] || ''}` : lesson.videoUrl.includes('youtu.be/') ? `https://www.youtube-nocookie.com/embed/${lesson.videoUrl.split('youtu.be/')[1].split(/[?&]/)[0]}` : lesson.videoUrl.replace('watch?v=', 'embed/');
  return <article className="lesson-builder-card" draggable onDragStart={(event) => event.dataTransfer.setData('text/plain', String(lesson.id))} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); onMove(Number(event.dataTransfer.getData('text/plain')), lesson.id); }}><div className="section-heading compact"><h3>↕ {lesson.title}</h3><button className="text-button" onClick={() => onDelete(lesson.id)}>Delete</button></div><div className="two-fields"><label>Lesson title<input value={lesson.title} onChange={(e) => onChange(lesson.id, 'title', e.target.value)} /></label><label>Duration in minutes<input type="number" min="0" value={lesson.durationMinutes || 0} onChange={(e) => onChange(lesson.id, 'durationMinutes', Number(e.target.value))} /></label></div><label>Description<textarea value={lesson.description || ''} onChange={(e) => onChange(lesson.id, 'description', e.target.value)} /></label><div className="two-fields"><label>Video type<select value={lesson.videoType || 'YOUTUBE'} onChange={(e) => onChange(lesson.id, 'videoType', e.target.value)}><option>YOUTUBE</option><option>VIMEO</option><option>UPLOAD</option></select></label>{lesson.videoType === 'UPLOAD' ? <label>Upload MP4<input type="file" accept="video/mp4" onChange={(e) => onUpload(lesson, e.target.files?.[0])} /></label> : <label>Video URL<input placeholder="https://youtu.be/... or https://vimeo.com/..." value={lesson.videoUrl || ''} onChange={(e) => onChange(lesson.id, 'videoUrl', e.target.value)} /></label>}</div><label className="check-row"><input type="checkbox" checked={lesson.isFreePreview || false} onChange={(e) => onChange(lesson.id, 'isFreePreview', e.target.checked)} /> Free preview</label><label>Notes and resources<textarea value={lesson.resourcesText || ''} onChange={(e) => onChange(lesson.id, 'resourcesText', e.target.value)} /></label>{lesson.videoUrl && <div className="lesson-preview">{lesson.videoType === 'UPLOAD' ? <video src={`http://localhost:4000${lesson.videoUrl}`} controls /> : <iframe src={preview} title={`${lesson.title} preview`} allow="encrypted-media; picture-in-picture" allowFullScreen />}</div>}<button className="small-button" onClick={() => onSave(lesson)}>Save lesson</button></article>;
}

function CourseStudentsPage() {
  const { courseId } = useParams(); const { data, error, busy } = useRequest(`/artisan/courses/${courseId}/students`, {}); const [search, setSearch] = useState('');
  const rows = (data.students || []).filter((row) => `${row.name} ${row.email}`.toLowerCase().includes(search.toLowerCase()));
  function exportCsv() { const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`; const csv = [['Name','Email','Enrolled','Progress','Lessons complete','Last active','Completed'], ...rows.map((row) => [row.name,row.email,new Date(row.enrolledAt).toISOString(),`${row.progressPercent}%`,`${row.lessonsCompleted}/${row.lessonCount}`,row.lastAccessedAt ? new Date(row.lastAccessedAt).toISOString() : '',row.completed ? 'Yes' : 'No'])].map((line) => line.map(quote).join(',')).join('\n'); const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); link.download = `course-${courseId}-students.csv`; link.click(); URL.revokeObjectURL(link.href); }
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow="Artisan portal" title="Course students" />{error && <DataError error={error} />}<div className="dashboard-stats"><div><span>Total students</span><strong>{data.totalStudents || 0}</strong></div><div><span>Average progress</span><strong>{data.averageProgress || 0}%</strong></div><div><span>Completion rate</span><strong>{data.completionRate || 0}%</strong></div><div><span>Course revenue</span><strong>{money(data.revenue || 0)}</strong></div></div><div className="filter-bar"><label>Search learners<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or email" /></label><button className="small-button" onClick={exportCsv}>Export CSV</button></div><div className="table-scroll"><table className="student-table"><thead><tr><th>Learner</th><th>Enrolled</th><th>Progress</th><th>Lessons</th><th>Last active</th><th>Status</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.name}<br /><span className="muted small">{row.email}</span></td><td>{new Date(row.enrolledAt).toLocaleDateString()}</td><td>{row.progressPercent}%</td><td>{row.lessonsCompleted}/{row.lessonCount}</td><td>{row.lastAccessedAt ? new Date(row.lastAccessedAt).toLocaleDateString() : 'Not yet'}</td><td>{row.completed ? 'Completed' : 'In progress'}</td></tr>)}</tbody></table></div></main>;
}
function ArtisanStudentsIndex() {
  const { data = [], error, busy } = useRequest('/artisan/dashboard', []);
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow="Artisan portal" title="Students">Choose one of your courses to see its learners and export their progress.</PageIntro><DataError error={error} /><div className="stack-list">{(data.courses || []).map((course) => <article className="content-panel section-heading compact" key={course.id}><div><p className="eyebrow">{course.artForm?.name}</p><h2>{course.title}</h2><p className="muted small">{course.enrollments?.length || 0} students</p></div><Link className="button button-outline" to={`/artisan/courses/${course.id}/students`}>View students →</Link></article>)}</div></main>;
}

function SiteFooter() { return <footer className="footer"><div><Link className="brand footer-brand" to="/">✿ KalaSetu</Link><p>Living traditions. Fair exchange. Shared learning.</p></div><div><p>Made with care for India's folk artists.</p><a className="text-link" href="/IMAGE_CREDITS.md" target="_blank" rel="noreferrer">Image credits</a></div></footer>; }
function Notice({ children, tone = 'info' }) { return <div className={`notice notice-${tone}`} role="status">{children}</div>; }
function PageIntro({ eyebrow, title, children }) { return <div className="page-intro"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{children && <p className="intro-copy">{children}</p>}</div>; }
function Loading() { return <div className="page-wrap"><p className="muted">Loading KalaSetu…</p></div>; }
function DataError({ error }) { return error ? <Notice tone="error">{error}</Notice> : null; }
function ProductCard({ product }) {
  const { add } = useCart(); const { user } = useAuth(); const t = labels[useContext(LanguageContext)]; const slug = product.artForm?.slug || 'madhubani';
  const imagePath = product.imagePaths?.split(',')[0];
  return <article className="catalog-card"><Link to={`/products/${product.id}`}><ArtworkImage src={imagePath} alt={`${product.title}, ${product.artForm?.name || 'folk art'} artwork`} slug={slug} /><div className="card-body"><p className="eyebrow">{product.artForm?.name}</p><h3>{product.title}</h3><p className="muted small">By {product.artisan?.displayName} · {product.artisan?.village}</p><strong>{money(product.price)}</strong></div></Link>{(!user || user.role === 'BUYER') && <button className="small-button" onClick={() => add({ key: `PRODUCT-${product.id}`, type: 'PRODUCT', id: product.id, title: product.title, price: product.price, artSlug: slug, imagePath })}>{t.addToCart}</button>}</article>;
}
function productPayload(fields, image) {
  const body = new FormData();
  Object.entries(fields).forEach(([key, value]) => body.append(key, String(value)));
  if (image) body.append('image', image);
  return body;
}
function CourseCard({ course }) { return <Link className="catalog-card course-card" to={`/courses/${course.id}`}><ArtworkImage src={course.thumbnailUrl || course.coverPath} alt={`${course.title} course`} slug={course.artForm?.slug} /><div className="card-body"><p className="eyebrow">{course.artForm?.name} · {course.lessons?.length || 0} lessons</p><h3>{course.title}</h3><p className="muted small">Taught by {course.artisan?.displayName}</p><strong>{money(course.price)}</strong></div></Link>; }
function SectionHeading({ label, title, link, linkText = 'View all' }) { return <div className="section-heading"><div><p className="eyebrow">{label}</p><h2>{title}</h2></div>{link && <Link to={link} className="text-link">{linkText} ↗</Link>}</div>; }

function Home() {
  const t = labels[useContext(LanguageContext)];
  const forms = useRequest('/art-forms', []); const products = useRequest('/products', []); const courses = useRequest('/courses', []);
  if (forms.busy) return <Loading />;
  const artisans = [...new Map((products.data || []).map((product) => [product.artisan.id, product.artisan])).values()];
  return <main><section className="hero"><div className="hero-inner"><div><p className="eyebrow">Art lives when it is shared</p><h1>Meet the hands behind India's folk art.</h1><p className="hero-copy">Discover living traditions, shop directly from artisans, and learn the craft from its makers.</p><div className="button-row"><Link className="button button-clay" to="/discover">{t.explore}</Link><Link className="button button-quiet" to="/shop">{t.browseShop}</Link></div><div className="hero-note"><span>✦</span> Artisan-led · Thoughtfully made · Fair trade</div></div><div className="hero-art"><span className="hero-flower">✿</span><div className="hero-caption"><strong>Living traditions</strong><span>Madhubani · Warli · Pattachitra · Bidri</span></div></div></div></section>
    <section className="page-wrap section-pad"><SectionHeading label="Discover" title="Stories rooted in place" link="/discover" /><div className="form-grid">{(forms.data || []).map((form) => <Link to={`/art-forms/${form.slug}`} className="form-card" key={form.id}><ArtworkImage src={form.galleryPaths?.[0]} alt={`${form.name} artwork from ${form.stateRegion}`} slug={form.slug} /><div><h3>{form.name}</h3><p>{form.stateRegion}</p></div><span className="arrow">↗</span></Link>)}</div></section>
    <section className="section-band"><div className="page-wrap section-pad"><SectionHeading label="Made by hand" title="Trending artworks" link="/shop" /><div className="product-grid">{(products.data || []).slice(0, 4).map((p) => <ProductCard product={p} key={p.id} />)}</div></div></section>
    <section className="page-wrap section-pad"><SectionHeading label="Learn from makers" title="New short courses" link="/learn" />{courses.error && <DataError error={courses.error} />}<div className="product-grid">{(courses.data || []).slice(0, 2).map((course) => <CourseCard course={course} key={course.id} />)}</div></section>
    {artisans.length > 0 && <section className="artisan-feature page-wrap"><div className="artisan-seal">✺</div><div><p className="eyebrow">Meet an artisan</p><h2>{artisans[0].displayName}</h2><p>{artisans[0].village}, {artisans[0].region}</p><p className="muted">A maker keeping a living tradition alive, one careful detail at a time.</p><Link className="text-link" to={`/artisans/${artisans[0].id}`}>Read the artisan's story ↗</Link></div></section>}
  </main>;
}

function ArtFormsPage() {
  const t = labels[useContext(LanguageContext)];
  const { data = [], error, busy } = useRequest('/art-forms', []);
  const [query, setQuery] = useState(''); const [state, setState] = useState(''); const [limit, setLimit] = useState(12);
  const states = [...new Set(data.flatMap((form) => (form.states || form.stateRegion || '').split(',').map((item) => item.trim()).filter(Boolean)))].sort();
  const filtered = data.filter((form) => (!query || `${form.name} ${form.region} ${form.stateRegion}`.toLowerCase().includes(query.toLowerCase())) && (!state || (form.states || form.stateRegion).toLowerCase().includes(state.toLowerCase())));
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow={t.discover} title={t.artFormsTitle}>Explore the history, motifs and process behind each tradition.</PageIntro><DataError error={error} /><div className="filter-bar"><label>Search<input value={query} onChange={(e)=>{setQuery(e.target.value);setLimit(12);}} placeholder="Name, state or region" /></label><label>State / region<select value={state} onChange={(e)=>setState(e.target.value)}><option value="">All regions</option>{states.map((item)=><option key={item}>{item}</option>)}</select></label></div><div className="explore-map"><p className="eyebrow">Browse states <span className="muted">· schematic map</span></p><svg className="india-schematic" viewBox="0 0 180 210" role="img" aria-label="Schematic outline map of India; choose a marked region"><path d="M72 8 111 24 132 50 156 72 145 100 126 114 119 145 99 183 79 204 63 181 58 153 42 131 29 102 22 76 42 51 48 26Z"/><g>{[['Punjab',66,47],['Uttar Pradesh',104,75],['Rajasthan',67,89],['Bihar',124,82],['Gujarat',47,112],['Maharashtra',78,127],['Odisha',121,119],['Karnataka',82,158],['Tamil Nadu',99,179]].map(([name,x,y])=><g key={name} onClick={()=>setState(name)} role="button" tabIndex="0" aria-label={`Show ${name} art forms`} onKeyDown={(e)=>e.key==='Enter'&&setState(name)}><circle cx={x} cy={y} r="7" className={state===name?'map-pin selected':'map-pin'}/><title>{name}</title></g>)}</g></svg><div className="map-state-list">{states.map((item)=><button key={item} className={state===item?'small-button':'text-button'} onClick={()=>setState(state===item?'':item)}>{item}</button>)}</div></div><p className="muted">Showing {Math.min(limit, filtered.length)} of {filtered.length} traditions</p><div className="form-grid form-grid-large">{filtered.slice(0,limit).map((form)=><Link to={`/art-forms/${form.slug}`} className="form-card" key={form.id}><ArtworkImage src={form.heroImage||form.galleryPaths?.[0]} alt={`${form.name} artwork from ${form.stateRegion}`} slug={form.slug} large /><div><h2>{form.name}</h2><p>{form.stateRegion}</p><p className="muted">{form.shortDescription||form.history}</p></div><span className="arrow">↗</span></Link>)}</div>{limit<filtered.length&&<button className="button button-outline" onClick={()=>setLimit(limit+12)}>Load more art forms</button>}</main>;
}

function ArtFormPage() {
  const { slug } = useParams(); const { data: form, error, busy } = useRequest(`/art-forms/${slug}`); const [tab, setTab] = useState('story');
  if (busy) return <Loading />;
  if (error) return <main className="page-wrap"><DataError error={error} /></main>;
  return <main><section className="art-hero page-wrap"><ArtworkImage src={form.heroImage||form.galleryPaths?.[0]} alt={`${form.name} folk artwork`} slug={form.slug} large /><div><p className="eyebrow">Art form · {form.stateRegion}</p><h1>{form.name}</h1><p>{form.shortDescription||form.history}</p><p className="muted">Materials: {form.materialsUsed||'See the process description.'}</p><p className="muted">GI tag: {form.giTagStatus||'Unverified'}</p></div></section><section className="page-wrap"><div className="tabs"><button className={tab === 'story' ? 'active' : ''} onClick={() => setTab('story')}>Story & process</button><button className={tab === 'shop' ? 'active' : ''} onClick={() => setTab('shop')}>Shop ({form.products.length})</button><button className={tab === 'learn' ? 'active' : ''} onClick={() => setTab('learn')}>Learn ({form.courses.length})</button></div>
    {tab === 'story' && <div className="story-content"><div className="story-grid"><article className="content-panel"><h2>History</h2><p>{form.history}</p><h2>Motifs and meaning</h2><p>{form.motifs}</p><h3>Symbolism</h3><p>{form.symbolism}</p><h3>Materials</h3><p>{form.materialsUsed||'Materials vary by community and maker.'}</p><h3>How it is made</h3><ol className="steps">{form.processSteps.split(';').map((step, index) => <li key={step}><span>{index + 1}</span>{step.trim()}</li>)}</ol></article><div><p className="eyebrow">A closer look</p><div className="gallery-grid">{form.galleryPaths.map((src, i) => <ArtworkImage key={src} src={src} alt={`${form.name} folk artwork, gallery image ${i + 1}`} slug={form.slug} />)}</div><Notice>Each artwork carries the maker's own interpretation of this tradition.</Notice></div></div><ArtProcessVideo form={form} /></div>}
    {tab === 'shop' && <div className="product-grid">{form.products.map((p) => <ProductCard product={p} key={p.id} />)}</div>}
    {tab === 'learn' && <div className="product-grid">{form.courses.map((c) => <CourseCard course={c} key={c.id} />)}</div>}
  </section></main>;
}

function ShopPage() {
  const t = labels[useContext(LanguageContext)];
  const [search, setSearch] = useSearchParams(); const artForm = search.get('artForm') || ''; const [minPrice, setMin] = useState(search.get('minPrice') || ''); const [maxPrice, setMax] = useState(search.get('maxPrice') || '');
  const path = `/products?${new URLSearchParams({ ...(artForm ? { artForm } : {}), ...(minPrice ? { minPrice } : {}), ...(maxPrice ? { maxPrice } : {}) })}`;
  const { data = [], error, busy } = useRequest(path, []); const forms = useRequest('/art-forms', []);
  function updateForm(value) { setSearch(value ? { artForm: value } : {}); }
  return <main className="page-wrap"><PageIntro eyebrow={t.shop} title={t.shopTitle}>Shop directly from folk artisans and find the story behind every piece.</PageIntro><div className="filter-bar"><label>Art form<select value={artForm} onChange={(event) => updateForm(event.target.value)}><option value="">All traditions</option>{(forms.data || []).map((form) => <option key={form.id} value={form.slug}>{form.name}</option>)}</select></label><label>Min price ₹<input type="number" min="0" placeholder="0" value={minPrice} onChange={(event) => setMin(event.target.value)} /></label><label>Max price ₹<input type="number" min="0" placeholder="Any" value={maxPrice} onChange={(event) => setMax(event.target.value)} /></label></div><DataError error={error} />{busy ? <Loading /> : data.length ? <div className="product-grid">{data.map((product) => <ProductCard product={product} key={product.id} />)}</div> : <Notice>No artworks match these filters.</Notice>}</main>;
}

function ProductPage() {
  const { id } = useParams(); const { data: p, error, busy } = useRequest(`/products/${id}`); const { add } = useCart(); const { user } = useAuth(); const t = labels[useContext(LanguageContext)];
  if (busy) return <Loading />;
  if (error) return <main className="page-wrap"><DataError error={error} /></main>;
  const share = Math.round((1 - p.artisan.commission) * 100);
  const imagePaths = p.imagePaths?.split(',').filter(Boolean) || [];
  const imagePath = imagePaths[0];
  return <main className="page-wrap detail-grid"><div className="product-detail-gallery">{imagePaths.map((path, index) => <ArtworkImage key={path} src={path} alt={`${p.title}, image ${index + 1}`} slug={p.artForm.slug} large={index === 0} />)}</div><div><p className="eyebrow">{p.artForm.name} · {p.artForm.stateRegion}</p><h1>{p.title}</h1><p className="price-large">{money(p.price)}</p><p>{p.description}</p>{(p.materials || p.dimensions || p.timeToMake) && <div className="product-specs"><h2>About this piece</h2>{p.materials && <p><strong>Materials:</strong> {p.materials}</p>}{p.dimensions && <p><strong>Size:</strong> {p.dimensions}</p>}{p.timeToMake && <p><strong>Time to make:</strong> {p.timeToMake}</p>}</div>}<div className="trust-card"><strong>{t.fairTrade}: {share}% goes to the artisan</strong><p>Your purchase supports the maker and their practice.</p></div>{(!user || user.role === 'BUYER') && <button className="button button-clay" onClick={() => add({ key: `PRODUCT-${p.id}`, type: 'PRODUCT', id: p.id, title: p.title, price: p.price, artSlug: p.artForm.slug, imagePath })}>Add to cart</button>}<div className="artisan-story"><p className="eyebrow">The maker</p><h2>{p.artisan.displayName}</h2><p className="muted">{p.artisan.village}, {p.artisan.region}</p><p>{p.artisan.story}</p><Link className="text-link" to={`/artisans/${p.artisan.id}`}>More from this artisan ↗</Link></div></div></main>;
}

function ArtisanPage() {
  const { id } = useParams(); const { data: artisan, error, busy } = useRequest(`/artisans/${id}`);
  if (busy) return <Loading />;
  if (error) return <main className="page-wrap"><DataError error={error} /></main>;
  return <main className="page-wrap"><section className="artisan-profile"><div className="artisan-seal">✿</div><div><p className="eyebrow">Artisan · {artisan.village}, {artisan.region}</p><h1>{artisan.displayName}</h1><p>{artisan.story}</p></div></section><SectionHeading label="From the studio" title="Artworks" /><div className="product-grid">{artisan.products.map((p) => <ProductCard key={p.id} product={p} />)}</div><SectionHeading label="Learn with the maker" title="Courses" /><div className="product-grid">{artisan.courses.map((c) => <CourseCard key={c.id} course={c} />)}</div></main>;
}

function CartPage() {
  const { cart, setCart, remove } = useCart(); const t = labels[useContext(LanguageContext)]; const navigate = useNavigate(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const { user } = useAuth(); const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const needsDelivery = cart.some((item) => ['PRODUCT', 'KIT', 'BUNDLE'].includes(item.type));
  const [shipping, setShipping] = useState({ name: user?.name || '', phone: '', address: '', city: '', state: '', postalCode: '' });
  function setShippingField(key, value) { setShipping((current) => ({ ...current, [key]: value })); }
  async function checkout() {
    if (!user) { navigate('/account'); return; }
    setBusy(true); setError('');
    try { const order = await api('/checkout', { method: 'POST', body: JSON.stringify({ items: cart.map((item) => ({ type: item.type, id: item.id, quantity: item.quantity })), shippingAddress: needsDelivery ? shipping : undefined }) }); setCart([]); navigate('/orders', { state: { message: `Order #${order.id} placed and paid using mock checkout.` } }); }
    catch (reason) { setError(reason.message); } finally { setBusy(false); }
  }
  return <main className="page-wrap"><PageIntro eyebrow="Your basket" title={t.cart}>Items are reserved when you complete mock checkout.</PageIntro>{error && <Notice tone="error">{error}</Notice>}{cart.length === 0 ? <div className="empty-state"><p>Your cart is waiting for something handmade.</p><Link to="/shop" className="button button-clay">Browse artworks</Link></div> : <div className="cart-layout"><div className="cart-list">{cart.map((item) => <div className="cart-row" key={item.key}><ArtworkImage src={item.imagePath} alt={`${item.title} folk artwork`} slug={item.artSlug} /><div className="cart-info"><h3>{item.title}</h3><p>{money(item.price)} each</p><div className="quantity-control"><button type="button" onClick={() => setCart(cart.map((row) => row.key === item.key ? { ...row, quantity: Math.max(1, row.quantity - 1) } : row))}>−</button><span>{item.quantity}</span><button type="button" onClick={() => setCart(cart.map((row) => row.key === item.key ? { ...row, quantity: row.quantity + 1 } : row))}>+</button></div></div><strong>{money(item.price * item.quantity)}</strong><button type="button" className="remove-button" onClick={() => remove(item.key)}>Remove</button></div>)}</div><aside className="summary-card"><h2>Order summary</h2><p><span>Subtotal</span><strong>{money(total)}</strong></p>{needsDelivery && <form id="checkout-form" className="shipping-form" onSubmit={(event) => { event.preventDefault(); checkout(); }}><h3>Delivery address</h3><label>Full name<input required minLength="2" maxLength="100" value={shipping.name} onChange={(e) => setShippingField('name', e.target.value)} /></label><label>Phone<input required type="tel" minLength="10" maxLength="30" value={shipping.phone} onChange={(e) => setShippingField('phone', e.target.value)} placeholder="10-digit phone number" /></label><label>Street address<textarea required minLength="5" maxLength="300" rows="2" value={shipping.address} onChange={(e) => setShippingField('address', e.target.value)} /></label><div className="shipping-city-state"><label>City<input required minLength="2" maxLength="100" value={shipping.city} onChange={(e) => setShippingField('city', e.target.value)} /></label><label>State<input required minLength="2" maxLength="100" value={shipping.state} onChange={(e) => setShippingField('state', e.target.value)} /></label></div><label>Postal code<input required minLength="5" maxLength="20" value={shipping.postalCode} onChange={(e) => setShippingField('postalCode', e.target.value)} /></label></form>}<p><span>Delivery</span><strong>Calculated later</strong></p><div className="summary-total"><span>Total</span><strong>{money(total)}</strong></div><button type={needsDelivery ? 'submit' : 'button'} form={needsDelivery ? 'checkout-form' : undefined} disabled={busy} className="button button-clay full-width" onClick={!needsDelivery ? checkout : undefined}>{busy ? 'Placing order…' : `${t.buyNow} · mock checkout`}</button><p className="muted tiny">This demo marks the order as paid. No real payment is collected.</p></aside></div>}</main>;
}

function OrdersPage() {
  const t = labels[useContext(LanguageContext)];
  const { data = [], error, busy } = useRequest('/orders'); const { state } = useNavigateState();
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow={t.ordersHeading} title={t.ordersHeading} />{state?.message && <Notice tone="success">{state.message}</Notice>}<DataError error={error} />{!data.length && <Notice>Your orders will appear here after checkout.</Notice>}<div className="stack-list">{data.map((order) => <article className="order-card" key={order.id}><div className="section-heading compact"><div><p className="eyebrow">Order #{order.id} · {new Date(order.createdAt).toLocaleDateString()}</p><h2>{order.status.toLowerCase()} · {order.paymentStatus.toLowerCase()}</h2></div><strong>{money(order.total)}</strong></div>{order.items.map((item) => <p className="order-line" key={item.id}>{item.titleSnapshot} <span>× {item.quantity} · {money(item.unitPrice * item.quantity)}</span></p>)}</article>)}</div></main>;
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
  const { id } = useParams(); const { data: course, error, busy } = useRequest(`/courses/${id}`); const { user } = useAuth(); const navigate = useNavigate(); const [notice, setNotice] = useState(''); const [failure, setFailure] = useState(''); const [working, setWorking] = useState(false); const [previewing, setPreviewing] = useState(null);
  if (busy) return <Loading />;
  if (error) return <main className="page-wrap"><DataError error={error} /></main>;
  const bundle = course.courseKits?.[0];
  async function buy(type) {
    if (!user) { navigate('/account'); return; }
    setWorking(true); setFailure('');
    try { const item = type === 'BUNDLE' ? { type, courseId: course.id, kitId: bundle.kit.id, quantity: 1 } : type === 'KIT' ? { type, id: bundle.kit.id, quantity: 1 } : { type: 'COURSE', id: course.id, quantity: 1 }; const order = await api('/checkout', { method: 'POST', body: JSON.stringify({ items: [item] }) }); setNotice(type === 'KIT' ? `Kit order #${order.id} placed.` : `You're enrolled! Order #${order.id} was paid with mock checkout.`); }
    catch (reason) { setFailure(reason.message); } finally { setWorking(false); }
  }
  return (
    <main className="page-wrap detail-grid course-detail">
      <ArtworkImage src={course.thumbnailUrl || course.coverPath} alt={`${course.title} course`} slug={course.artForm.slug} large />
      <div>
        <p className="eyebrow">{course.artForm.name} · {course.lessons.length} lessons · {course.level}</p>
        <h1>{course.title}</h1><p className="muted">With {course.artisan.displayName} · {course.artisan.village}</p>
        <p>{course.description}</p><p className="price-large">{money(course.price)}</p>
        {notice && <Notice tone="success">{notice} <Link to="/learning">Go to My Learning →</Link></Notice>}
        {failure && <Notice tone="error">{failure}</Notice>}
        {(!user || user.role === 'BUYER') && <div className="button-row"><button disabled={working} className="button button-clay" onClick={() => buy('COURSE')}>{working ? 'Please wait…' : 'Enroll · mock checkout'}</button>{bundle && <button disabled={working} className="button button-outline" onClick={() => buy('BUNDLE')}>Course + kit · 10% off</button>}</div>}
        {course.whatYouWillLearn && <section className="content-panel"><h2>What you will learn</h2><ul>{course.whatYouWillLearn.split('\n').filter(Boolean).map((item) => <li key={item}>{item}</li>)}</ul></section>}
        {course.requirements && <p className="muted small">Requirements: {course.requirements}</p>}
        <section className="content-panel lesson-list"><h2>Course lessons</h2>{course.lessons.map((lesson, index) => (
          <div key={lesson.id}>
            <div className="lesson-row"><span className="lesson-number">{String(index + 1).padStart(2, '0')}</span><div><strong>{lesson.title}</strong><p className="muted small">{lesson.durationMinutes || 0} minutes {lesson.isFreePreview ? '· Free preview' : '· Opens after enrollment'}</p></div>{lesson.isFreePreview && <button className="text-button" onClick={() => setPreviewing(previewing === lesson.id ? null : lesson.id)}>{previewing === lesson.id ? 'Close preview' : 'Watch preview'}</button>}</div>
            {previewing === lesson.id && (lesson.videoType === 'UPLOAD' ? <video className="lesson-video" src={lessonEmbedUrl(lesson)} controls /> : <iframe className="video-frame" src={lessonEmbedUrl(lesson)} title={`${lesson.title} preview`} allow="encrypted-media; picture-in-picture" allowFullScreen />)}
          </div>
        ))}</section>
        {bundle && <div className="trust-card"><p className="eyebrow">Recommended materials</p><h3>{bundle.kit.title}</h3><p>{bundle.kit.description}</p><p>Separate prices {money(course.price + bundle.kit.price)} · bundle {money((course.price + bundle.kit.price) * (1 - bundle.discount))}</p>{(!user || user.role === 'BUYER') && <div className="button-row"><button className="text-button" onClick={() => buy('KIT')}>Buy kit · {money(bundle.kit.price)}</button><button className="text-button" onClick={() => buy('BUNDLE')}>Buy course + kit bundle ↗</button></div>}</div>}
      </div>
    </main>
  );
}

function LearningPage() {
  const t = labels[useContext(LanguageContext)];
  const { data = [], error, busy, setData } = useRequest('/learning', []); const [notice, setNotice] = useState(''); const [watching, setWatching] = useState(null); const [resumed, setResumed] = useState(false);
  useEffect(() => { if (!resumed && data.length) { const row = data[0]; const nextLesson = row.course.lessons.find((lesson) => !row.progress.some((p) => p.lessonId === lesson.id && p.completed)); setWatching(row.lastLessonId || nextLesson?.id || null); setResumed(true); } }, [data, resumed]);
  async function openLesson(row, lesson, isWatching) {
    if (isWatching) { setWatching(null); return; }
    setWatching(lesson.id);
    try { const updated = await api(`/lessons/${lesson.id}/access`, { method: 'POST', body: JSON.stringify({}) }); setData((items) => items.map((item) => item.id === row.id ? { ...item, lastLessonId: updated.lastLessonId, lastAccessedAt: updated.lastAccessedAt } : item)); }
    catch (reason) { setNotice(reason.message); }
  }
  async function complete(enrollment, lesson) {
    try { const result = await api(`/lessons/${lesson.id}/progress`, { method: 'POST', body: JSON.stringify({ completed: true }) }); setData((rows) => rows.map((row) => row.id === enrollment.id ? { ...row, progress: [...row.progress.filter((p) => p.lessonId !== lesson.id), result.progress], completedAt: result.enrollment.completedAt, lastLessonId: result.enrollment.lastLessonId, completedCount: row.progress.some((p) => p.lessonId === lesson.id && p.completed) ? row.completedCount : row.completedCount + 1 } : row)); setNotice('Lesson marked complete.'); }
    catch (reason) { setNotice(reason.message); }
  }
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow={t.learningTitle} title={t.learningTitle}>Return to an enrolled course and track your progress.</PageIntro>{notice && <Notice tone="success">{notice}</Notice>}<DataError error={error} />{!data.length && <div className="empty-state"><p>You have no courses yet.</p><Link to="/learn" className="button button-clay">{t.exploreCourses}</Link></div>}<div className="stack-list">{data.map((row) => <article className="learning-card" key={row.id}><div className="section-heading compact"><div><p className="eyebrow">{row.course.artForm.name} · {row.course.artisan.displayName}</p><h2>{row.course.title}</h2></div><strong>{row.completedCount}/{row.lessonCount} complete</strong></div><div className="progress-track"><span style={{ width: `${row.lessonCount ? (row.completedCount / row.lessonCount) * 100 : 0}%` }} /></div><p className="muted small">{row.completedAt ? 'Course completed' : row.lastLessonId ? 'Resume your last lesson below.' : 'Start with your first lesson.'}</p>{row.course.lessons.map((lesson) => { const done = row.progress.some((p) => p.lessonId === lesson.id && p.completed); const isWatching = watching === lesson.id; return <div key={lesson.id}><div className="watch-row"><div><strong>{done ? '✓ ' : ''}{lesson.title}</strong><p className="muted small">{lesson.durationMinutes || 0} minutes</p></div><div>{!done && <button className="small-button" onClick={() => complete(row, lesson)}>Mark complete</button>}<button className="text-button" onClick={() => openLesson(row, lesson, isWatching)}>{isWatching ? 'Close video' : 'Watch lesson'}</button></div></div>{isWatching && (lesson.videoType === 'UPLOAD' ? <video className="lesson-video" src={lessonEmbedUrl(lesson)} controls /> : <iframe className="video-frame" src={lessonEmbedUrl(lesson)} title={lesson.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />)}</div>; })}</article>)}</div></main>;
}

function KitsPage() {
  const t = labels[useContext(LanguageContext)];
  const { data = [], error, busy } = useRequest('/kits', []); const { add } = useCart(); const { user } = useAuth();
  if (busy) return <Loading />;
  return <main className="page-wrap"><PageIntro eyebrow={t.materials} title={t.materialsTitle}>Materials chosen and packed by artisans. Look for a course pairing to save 10%.</PageIntro><DataError error={error} /><div className="product-grid">{data.map((kit) => { const link = kit.courseKits?.[0]; return <article className="catalog-card" key={kit.id}><ArtMark slug={kit.artForm.slug} /><div className="card-body"><p className="eyebrow">{kit.artForm.name} · {kit.artisan.displayName}</p><h3>{kit.title}</h3><p>{kit.description}</p><p className="muted small">Includes: {kit.materials}</p><strong>{money(kit.price)}</strong>{link && <p className="discount-note">Pair with {link.course.title} for 10% off</p>}</div>{(!user || user.role === 'BUYER') && <button className="small-button" onClick={() => add({ key: `KIT-${kit.id}`, type: 'KIT', id: kit.id, title: kit.title, price: kit.price, artSlug: kit.artForm.slug })}>Add kit to cart</button>}</article>; })}</div></main>;
}

function AccountPage() {
  const { user, signIn, signUp } = useAuth(); const navigate = useNavigate(); const [mode, setMode] = useState('login'); const [form, setForm] = useState({ name: '', email: '', password: '', role: 'BUYER' }); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={homeForRole(user.role)} replace />;
  async function submit(event) { event.preventDefault(); setError(''); setBusy(true); try { const nextUser = mode === 'login' ? await signIn({ email: form.email, password: form.password }) : await signUp(form); navigate(homeForRole(nextUser.role)); } catch (reason) { setError(reason.message); } finally { setBusy(false); } }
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
    <section className="content-panel"><h2>Course builder</h2><p className="muted">Add videos, publish courses and manage learners from the course studio.</p><Link to="/artisan/courses" className="button button-outline">Open My Courses →</Link></section>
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

const emptyArtForm = { name:'', slug:'', states:'', region:'', stateRegion:'', shortDescription:'', history:'', motifs:'', symbolism:'', processSteps:'', materialsUsed:'', galleryPaths:'', videoUrl:'', giTagStatus:'Unverified — check exact registered name', status:'DRAFT' };

function AdminArtFormsPage() {
  const forms = useRequest('/admin/art-forms', []); const suggestions = useRequest('/admin/art-form-suggestions', []);
  const [form, setForm] = useState(emptyArtForm); const [editing, setEditing] = useState(null); const [image, setImage] = useState(null); const [video, setVideo] = useState(null); const [message, setMessage] = useState(''); const [failure, setFailure] = useState('');
  function startEdit(row) { setEditing(row.id); setForm({ ...emptyArtForm, ...row, galleryPaths: row.galleryPaths || '' }); setImage(null); setVideo(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  async function save(event) {
    event.preventDefault(); setFailure(''); setMessage('');
    const body = new FormData(); Object.entries(form).forEach(([key,value])=>body.append(key, String(value ?? ''))); if(image)body.append('image',image); if(video)body.append('video',video);
    try { const saved = await api(`/admin/art-forms${editing?`/${editing}`:''}`, { method: editing?'PUT':'POST', body }); forms.setData((rows)=>editing?rows.map((row)=>row.id===saved.id?saved:row):[...rows,saved].sort((a,b)=>a.name.localeCompare(b.name))); setForm(emptyArtForm); setEditing(null); setImage(null); setVideo(null); setMessage('Art form saved.'); }
    catch(error){setFailure(error.message);}
  }
  async function remove(row) { if(!window.confirm(`Delete ${row.name}?`))return; try { await api(`/admin/art-forms/${row.id}`,{method:'DELETE'}); forms.setData((rows)=>rows.filter((item)=>item.id!==row.id)); setMessage('Art form deleted.'); setFailure(''); } catch(error){setFailure(error.message);} }
  async function review(row, approved) { try { await api(`/admin/art-form-suggestions/${row.id}/review`,{method:'POST',body:JSON.stringify({approved})}); suggestions.setData((items)=>items.map((item)=>item.id===row.id?{...item,status:approved?'APPROVED':'REJECTED'}:item)); setMessage(approved?'Suggestion approved as a draft. Complete its details before publishing.':'Suggestion declined.'); } catch(error){setFailure(error.message);} }
  return <main className="page-wrap"><PageIntro eyebrow="KalaSetu administration" title="Art form library">Edit the public traditions catalogue and review artisan suggestions.</PageIntro>{message&&<Notice tone="success">{message}</Notice>}{failure&&<Notice tone="error">{failure}</Notice>}<form className="content-panel form-stack art-form-editor" onSubmit={save}><h2>{editing?'Edit art form':'Add art form'}</h2><div className="two-fields"><label>Name<input required minLength="2" value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})}/></label><label>URL slug<input value={form.slug} onChange={(e)=>setForm({...form,slug:e.target.value})} placeholder="Created from name when blank"/></label></div><div className="two-fields"><label>State(s)<input required value={form.states} onChange={(e)=>setForm({...form,states:e.target.value,stateRegion:e.target.value})}/></label><label>Region<input value={form.region} onChange={(e)=>setForm({...form,region:e.target.value})}/></label></div><label>Short description<input required maxLength="400" value={form.shortDescription} onChange={(e)=>setForm({...form,shortDescription:e.target.value})}/></label><label>History<textarea required minLength="20" value={form.history} onChange={(e)=>setForm({...form,history:e.target.value})}/></label><label>Motifs<textarea required value={form.motifs} onChange={(e)=>setForm({...form,motifs:e.target.value})}/></label><label>Symbolism<textarea required value={form.symbolism} onChange={(e)=>setForm({...form,symbolism:e.target.value})}/></label><label>Process steps <span className="muted small">Separate steps with semicolons</span><textarea required value={form.processSteps} onChange={(e)=>setForm({...form,processSteps:e.target.value})}/></label><label>Materials used<input value={form.materialsUsed} onChange={(e)=>setForm({...form,materialsUsed:e.target.value})}/></label><label>Gallery image paths <span className="muted small">Separate local /uploads paths with commas</span><input value={form.galleryPaths} onChange={(e)=>setForm({...form,galleryPaths:e.target.value})}/></label><label>Hero image upload (JPG, PNG, WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e)=>setImage(e.target.files?.[0]||null)}/></label><label>Related/making video upload (MP4 or WebM, up to 100 MB)<input type="file" accept="video/mp4,video/webm" onChange={(e)=>setVideo(e.target.files?.[0]||null)}/></label><label>Or video URL<input value={form.videoUrl} onChange={(e)=>setForm({...form,videoUrl:e.target.value})} placeholder="YouTube URL or /uploads/artforms/..."/></label><div className="two-fields"><label>GI tag status<input value={form.giTagStatus} onChange={(e)=>setForm({...form,giTagStatus:e.target.value})}/></label><label>Publication status<select value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}><option>DRAFT</option><option>PUBLISHED</option></select></label></div><div className="button-row"><button className="button button-clay">{editing?'Save changes':'Create art form'}</button>{editing&&<button type="button" className="button button-outline" onClick={()=>{setForm(emptyArtForm);setEditing(null);}}>Cancel edit</button>}</div></form><section className="content-panel"><SectionHeading label="Library" title={`${forms.data.length} art forms`}/>{forms.data.map((row)=><div className="watch-row" key={row.id}><div><strong>{row.name}</strong><p className="muted small">{row.stateRegion} · {row.status} · GI: {row.giTagStatus}</p></div><div className="button-row"><button className="small-button" onClick={()=>startEdit(row)}>Edit / publish</button><button className="small-button button-muted" onClick={()=>remove(row)}>Delete</button></div></div>)}</section><section className="content-panel"><SectionHeading label="Community" title="Artisan suggestions"/>{suggestions.data.filter((row)=>row.status==='PENDING').map((row)=><article className="admin-applicant" key={row.id}><h3>{row.name} · {row.stateRegion}</h3><p>{row.description}</p><p className="muted">{row.rationale}</p>{row.referenceUrl && <p><a className="text-link" href={row.referenceUrl} target="_blank" rel="noreferrer">Reference link ↗</a></p>}{row.imagePath && <img className="suggestion-image-preview" src={`http://localhost:4000${row.imagePath}`} alt={`${row.name} reference`} />}<p className="small">Suggested by {row.user.name} ({row.user.email})</p><div className="button-row"><button className="small-button" onClick={()=>review(row,true)}>Approve as draft</button><button className="small-button button-muted" onClick={()=>review(row,false)}>Decline</button></div></article>)}{!suggestions.busy&&!suggestions.data.some((row)=>row.status==='PENDING')&&<p className="muted">No suggestions are waiting.</p>}</section></main>;
}

function ArtFormSuggestionPage() {
  const [form,setForm]=useState({name:'',stateRegion:'',description:'',rationale:''}); const [message,setMessage]=useState(''); const [failure,setFailure]=useState('');
  async function submit(event){event.preventDefault();setFailure('');setMessage('');try{await api('/art-form-suggestions',{method:'POST',body:JSON.stringify(form)});setForm({name:'',stateRegion:'',description:'',rationale:''});setMessage('Your suggestion is with the admin team for review.');}catch(error){setFailure(error.message);}}
  return <main className="page-wrap"><PageIntro eyebrow="Artisan portal" title="Suggest an art form">Help us document a living tradition that is missing from the public catalogue.</PageIntro>{message&&<Notice tone="success">{message}</Notice>}{failure&&<Notice tone="error">{failure}</Notice>}<form className="content-panel form-stack" onSubmit={submit}><label>Art form name<input required minLength="3" maxLength="100" value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})}/></label><label>State / region<input required value={form.stateRegion} onChange={(e)=>setForm({...form,stateRegion:e.target.value})}/></label><label>What is the art form?<textarea required minLength="20" maxLength="1200" value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})}/></label><label>Why should KalaSetu include it?<textarea required minLength="10" maxLength="1200" value={form.rationale} onChange={(e)=>setForm({...form,rationale:e.target.value})}/></label><button className="button button-clay">Submit for review</button></form></main>;
}

function AdminPage() {
  const pending = useRequest('/admin/artisans/pending', []); const orders = useRequest('/admin/orders', []); const [reasons, setReasons] = useState({}); const [message, setMessage] = useState(''); const [messageError, setMessageError] = useState(false);
  async function decide(id, approved, rejectionReason = '') { setMessage(''); setMessageError(false); try { await api(`/admin/artisans/${id}/approve`, { method: 'POST', body: JSON.stringify({ approved, rejectionReason }) }); pending.setData((rows) => rows.filter((row) => row.id !== id)); setMessage(approved ? 'Artisan profile approved.' : 'Artisan profile rejected. The reason was sent with the profile.'); } catch (reason) { setMessage(reason.message); setMessageError(true); } }
  return <main className="page-wrap"><PageIntro eyebrow="KalaSetu administration" title="Community review">Review the submitted profile before approving an artisan.</PageIntro>{message && <Notice tone={messageError ? 'error' : 'success'}>{message}</Notice>}<section className="content-panel"><SectionHeading label="Review" title="Pending artisans" />{pending.error && <DataError error={pending.error} />}{!pending.busy && !pending.data.length && <p className="muted">No applications are waiting.</p>}{pending.data.map((artisan) => <article className="admin-applicant" key={artisan.id}><ProfileSummary profile={artisan} /><p className="muted small">Account: {artisan.user.name} · {artisan.user.email}</p><div className="button-row"><button className="small-button" onClick={() => decide(artisan.id, true)}>Approve</button></div><form className="reject-form" onSubmit={(event) => { event.preventDefault(); decide(artisan.id, false, reasons[artisan.id]); }}><label>Reason for rejection<textarea required minLength="8" maxLength="1000" value={reasons[artisan.id] || ''} onChange={(event) => setReasons({ ...reasons, [artisan.id]: event.target.value })} placeholder="Explain what the artisan should update." /></label><button className="small-button button-muted">Reject application</button></form></article>)}</section><section className="content-panel"><SectionHeading label="Marketplace" title="All orders" />{orders.error && <DataError error={orders.error} />}{orders.data.map((order) => <div key={order.id} className="watch-row"><div><strong>Order #{order.id} · {order.user.name}</strong><p className="muted small">{order.items.map((item) => item.titleSnapshot).join(', ')} · {order.status.toLowerCase()} · {order.paymentStatus.toLowerCase()}</p></div><strong>{money(order.total)}</strong></div>)}</section></main>;
}

function NotFound() { return <main className="page-wrap empty-state"><p className="eyebrow">404</p><h1>We could not find that page.</h1><Link className="button button-clay" to="/">Return home</Link></main>; }

export default App;
