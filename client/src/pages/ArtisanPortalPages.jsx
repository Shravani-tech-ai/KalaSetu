import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, money } from '../services/api';

// Keep page data loading explicit and easy to follow for new contributors.
function usePortalData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let active = true;
    setBusy(true);
    api(path).then((result) => { if (active) { setData(result); setError(''); } })
      .catch((reason) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [path]);
  return { data, error, busy };
}

const photoUrl = (path) => path?.startsWith('/uploads/')
  ? `${(import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/api\/?$/, '')}${path}`
  : path;

// Step 1 separates every Artisan Portal URL. Later steps will move the current
// dashboard forms and listing logic into the matching pages below.
function PortalPage({ title, subtitle, detail, links = [] }) {
  return <main className="page-wrap artisan-page">
    <header className="page-intro">
      <p className="eyebrow">Artisan portal</p>
      <h1>{title}</h1>
      <p className="intro-copy">{subtitle}</p>
    </header>
    <section className="content-panel artisan-page-panel">
      <h2>{title}</h2>
      <p className="muted">{detail}</p>
      {links.length > 0 && <div className="button-row">{links.map((link) => <Link className="button button-outline" to={link.to} key={link.to}>{link.label}</Link>)}</div>}
    </section>
  </main>;
}

export function DashboardPage() {
  const { user } = useAuth();
  const { data, error, busy } = usePortalData('/artisan/dashboard');
  if (busy && !data) return <main className="page-wrap artisan-page"><p>Loading your studio…</p></main>;
  if (error || !data) return <main className="page-wrap artisan-page"><div className="notice notice-error">{error || 'Studio information is unavailable.'}</div></main>;

  const products = data.products || [];
  const courses = data.courses || [];
  const allItems = data.orders || [];
  const orderMap = new Map();
  allItems.forEach((item) => {
    const order = item.order;
    if (order && !orderMap.has(order.id)) orderMap.set(order.id, { ...order, itemTitle: item.product?.title || item.course?.title || item.kit?.title || 'KalaSetu item' });
  });
  const recentOrders = [...orderMap.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
  const recentEnrollments = courses.flatMap((course) => (course.enrollments || []).map((enrollment) => ({ ...enrollment, courseTitle: course.title })))
    .sort((a, b) => new Date(b.enrolledAt) - new Date(a.enrolledAt)).slice(0, 5);
  const productOrSaleExists = products.length > 0 || recentOrders.length > 0;
  const activeProducts = products.filter((product) => product.status === 'ACTIVE' && Number(product.stock) > 0).length;
  const activeCourses = courses.filter((course) => course.status === 'PUBLISHED').length;
  const newOrders = [...orderMap.values()].filter((order) => order.status === 'PLACED').length;
  const todos = [];
  if (!data.profile?.photoPath) todos.push({ text: 'Add a profile photo to introduce your studio.', to: '/artisan/profile' });
  if (!activeCourses) todos.push({ text: 'Publish your first course for learners.', to: '/artisan/courses/new' });
  if (newOrders) todos.push({ text: `Ship ${newOrders} new order${newOrders === 1 ? '' : 's'} and keep buyers updated.`, to: '/artisan/orders' });

  return <main className="page-wrap artisan-page">
    <header className="page-intro"><p className="eyebrow">Your studio</p><h1>Namaste, {data.profile?.displayName || user?.name || 'Artisan'}</h1><p className="intro-copy">Here is what is happening with your KalaSetu studio.</p></header>
    {!productOrSaleExists && <section className="content-panel studio-stepper"><p className="eyebrow">Your first sale</p><h2>Set up your artisan studio</h2><div className="studio-steps"><span className="is-done">✓ Profile started</span><span className={products.length ? 'is-done' : ''}>{products.length ? '✓' : '2'} Add your first product</span><span>{recentOrders.length ? '✓' : '3'} Welcome your first buyer</span></div><p className="muted">Your profile is reviewed by KalaSetu before you can publish listings.</p><Link className="button button-outline" to="/artisan/profile">Review my profile</Link></section>}
    <section className="dashboard-stats studio-stats" aria-label="Studio summary">
      <div><span>Available earnings</span><strong>{money(data.earnings)}</strong><small>After KalaSetu commission</small></div>
      <div><span>Active products</span><strong>{activeProducts}</strong></div>
      <div><span>Active courses</span><strong>{activeCourses}</strong></div>
      <div><span>New orders</span><strong>{newOrders}</strong></div>
    </section>
    <section className="content-panel"><div className="section-heading"><div><p className="eyebrow">Shortcuts</p><h2>Quick actions</h2></div></div><div className="button-row"><Link className="button button-clay" to="/artisan/products/new">＋ Add product</Link><Link className="button button-outline" to="/artisan/courses/new">＋ Create course</Link><Link className="button button-outline" to="/artisan/kits/new">＋ Add kit</Link></div></section>
    {todos.length > 0 && <section className="content-panel"><p className="eyebrow">Next steps</p><h2>Your to-do list</h2><ul className="studio-todos">{todos.map((todo) => <li key={todo.text}><span>{todo.text}</span><Link to={todo.to}>Open →</Link></li>)}</ul></section>}
    <section className="studio-columns">
      <div className="content-panel"><div className="section-heading"><div><p className="eyebrow">Fulfilment</p><h2>Recent orders</h2></div><Link to="/artisan/orders">View all →</Link></div>{recentOrders.length ? <div className="studio-list">{recentOrders.map((order) => <article key={order.id}><div><strong>{order.itemTitle}</strong><span>{order.user?.name || 'KalaSetu buyer'} · {new Date(order.createdAt).toLocaleDateString()}</span></div><span className="status-pill">{order.status?.toLowerCase() || 'placed'}</span></article>)}</div> : <p className="muted">Orders from your buyers will show here.</p>}</div>
      <div className="content-panel"><div className="section-heading"><div><p className="eyebrow">Learning</p><h2>Recent enrollments</h2></div><Link to="/artisan/students">View all →</Link></div>{recentEnrollments.length ? <div className="studio-list">{recentEnrollments.map((row) => <article key={row.id}><div><strong>{row.user?.name || 'Learner'}</strong><span>{row.courseTitle} · {new Date(row.enrolledAt).toLocaleDateString()}</span></div></article>)}</div> : <p className="muted">Learner enrollments will show here once a course is published.</p>}</div>
    </section>
  </main>;
}

export function ProfilePage() {
  const { data, error, busy } = usePortalData('/artisan/dashboard');
  const [forms, setForms] = useState([]);
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewSrc, setPreviewSrc] = useState('');
  useEffect(() => { api('/art-forms').then(setForms).catch(() => {}); }, []);
  useEffect(() => {
    if (data?.profile) setForm({ displayName: data.profile.displayName || '', village: data.profile.village || '', region: data.profile.region || '', artFormId: String(data.profile.artFormId || ''), bio: data.profile.bio || '', story: data.profile.story || '', photoPath: data.profile.photoPath || '' });
  }, [data]);
  useEffect(() => () => { if (previewSrc) URL.revokeObjectURL(previewSrc); }, [previewSrc]);
  if (busy && !form) return <main className="page-wrap artisan-page"><p>Loading your profile…</p></main>;
  if (error || !form) return <main className="page-wrap artisan-page"><div className="notice notice-error">{error || 'Your profile could not be loaded.'}</div></main>;
  const profile = data.profile;
  const readOnly = profile.status === 'PENDING' && Boolean(profile.submittedAt);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  async function uploadPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setFailure('Choose a JPG or PNG image.'); return; }
    if (file.size > 2 * 1024 * 1024) { setFailure('Profile photo must be 2 MB or smaller.'); return; }
    setFailure(''); setNotice('Uploading photo…');
    const localPreview = URL.createObjectURL(file);
    setPreviewSrc(localPreview);
    try {
      const body = new FormData(); body.append('image', file);
      const result = await api('/artisan/profile/photo', { method: 'POST', body });
      update('photoPath', result.photoPath); setNotice('Photo uploaded. Save your profile to apply the changes.');
    } catch (reason) { setPreviewSrc(''); setFailure(reason.message); setNotice(''); }
  }

  async function save(event) {
    event.preventDefault(); setSaving(true); setFailure(''); setNotice('');
    try {
      const result = await api('/artisan/profile', { method: 'PUT', body: JSON.stringify({ ...form, artFormId: Number(form.artFormId) }) });
      setNotice(result.resubmitted ? 'Profile updated and sent for review.' : 'Your profile has been saved.');
    } catch (reason) { setFailure(reason.message); }
    finally { setSaving(false); }
  }

  return <main className="page-wrap artisan-page">
    <header className="page-intro"><p className="eyebrow">Your public story</p><h1>My Profile</h1><p className="intro-copy">Tell buyers who you are, where you work and how your craft is made.</p></header>
    {readOnly && <div className="notice">Your submitted artisan profile is read-only while KalaSetu reviews it.</div>}
    {failure && <div className="notice notice-error" role="alert">{failure}</div>}{notice && <div className="notice notice-success" role="status">{notice}</div>}
    <form className="content-panel profile-form studio-profile-form" onSubmit={save}>
      <div className="studio-photo-row"><div className="profile-avatar">{(previewSrc || photoUrl(form.photoPath)) ? <img src={previewSrc || photoUrl(form.photoPath)} alt={`${form.displayName || 'Artisan'} profile`} /> : <span>{form.displayName?.charAt(0)?.toUpperCase() || '✿'}</span>}</div><div><h2>Profile photo</h2><p className="muted">A clear photo helps buyers connect with your work. JPG or PNG, up to 2 MB.</p>{!readOnly && <div className="button-row"><label className="button button-outline upload-photo-button">Choose photo<input type="file" accept="image/jpeg,image/png" onChange={uploadPhoto} /></label>{form.photoPath && <button type="button" className="text-button" onClick={() => { update('photoPath', ''); setPreviewSrc(''); }}>Remove photo</button>}</div>}</div></div>
      <div className="form-grid studio-form-grid">
        <label>Display name<input required minLength="2" maxLength="100" disabled={readOnly} value={form.displayName} onChange={(e) => update('displayName', e.target.value)} /></label>
        <label>Village or town<input required minLength="2" maxLength="100" disabled={readOnly} value={form.village} onChange={(e) => update('village', e.target.value)} /></label>
        <label>State / region<input required minLength="2" maxLength="120" disabled={readOnly} value={form.region} onChange={(e) => update('region', e.target.value)} /></label>
        <label>Primary art form<select required disabled={readOnly} value={form.artFormId} onChange={(e) => update('artFormId', e.target.value)}><option value="">Choose an art form</option>{forms.map((artForm) => <option key={artForm.id} value={artForm.id}>{artForm.name}</option>)}</select></label>
        <label className="studio-wide-field">Short introduction<input required minLength="10" maxLength="500" disabled={readOnly} value={form.bio} onChange={(e) => update('bio', e.target.value)} placeholder="A few lines about your practice" /></label>
        <label className="studio-wide-field">Your story<textarea required minLength="20" maxLength="2000" rows="6" disabled={readOnly} value={form.story} onChange={(e) => update('story', e.target.value)} placeholder="How did you learn this art? What would you like buyers to know?" /></label>
      </div>
      {!readOnly && <button className="button button-clay" disabled={saving}>{saving ? 'Saving…' : profile.status === 'REJECTED' ? 'Save and resubmit' : 'Save profile'}</button>}
    </form>
    <section className="content-panel studio-public-preview"><div className="section-heading"><div><p className="eyebrow">Public page preview</p><h2>How buyers will see you</h2></div><Link className="button button-outline" to={`/artisans/${profile.id}`}>Preview public page ↗</Link></div><div className="studio-preview-card"><div className="profile-avatar">{(previewSrc || photoUrl(form.photoPath)) ? <img src={previewSrc || photoUrl(form.photoPath)} alt="" /> : <span>{form.displayName?.charAt(0)?.toUpperCase() || '✿'}</span>}</div><div><h3>{form.displayName || 'Your name'}</h3><p className="muted">{form.village || 'Village'}, {form.region || 'State'} · {forms.find((row) => String(row.id) === form.artFormId)?.name || 'Art form'}</p><p>{form.bio || 'Your introduction will appear here.'}</p><p>{form.story || 'Your story will appear here on your public artisan page.'}</p></div></div></section>
  </main>;
}

export function ProductsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [reload, setReload] = useState(0);
  const { data, error, busy } = usePortalData(`/artisan/dashboard?refresh=${reload}`);
  const rows = (data?.products || []).filter((product) => {
    const productStatus = product.status === 'DRAFT' ? 'DRAFT' : product.stock < 1 ? 'OUT' : 'ACTIVE';
    return (status === 'ALL' || status === productStatus) && `${product.title} ${product.artForm?.name || ''}`.toLowerCase().includes(search.toLowerCase());
  });
  async function toggle(product) {
    setActionError(''); setMessage('');
    try { await api(`/products/${product.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: product.status === 'DRAFT' ? 'ACTIVE' : 'DRAFT' }) }); setMessage(`${product.title} listing updated.`); setReload((n) => n + 1); }
    catch (reason) { setActionError(reason.message); }
  }
  async function remove(product) {
    if (!window.confirm(`Delete “${product.title}”? This cannot be undone.`)) return;
    setActionError(''); setMessage('');
    try { await api(`/products/${product.id}`, { method: 'DELETE' }); setMessage('Product deleted.'); setReload((n) => n + 1); }
    catch (reason) { setActionError(reason.message); }
  }
  return <main className="page-wrap artisan-page">
    <header className="page-intro"><p className="eyebrow">Your catalogue</p><h1>My Products</h1><p className="intro-copy">Manage your artwork listings, images and stock.</p></header>
    <div className="products-toolbar"><label>Search products<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or art form" /></label><label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="ALL">All products</option><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="OUT">Out of stock</option></select></label><Link className="button button-clay" to="/artisan/products/new">＋ Add product</Link></div>
    {message && <div className="notice notice-success" role="status">{message}</div>}{(error || actionError) && <div className="notice notice-error" role="alert">{actionError || error}</div>}
    {busy && !data ? <div className="content-panel">Loading your products…</div> : rows.length ? <div className="artisan-product-grid">{rows.map((product) => {
      const images = (product.imagePaths || '').split(',').filter(Boolean);
      const label = product.status === 'DRAFT' ? 'Draft' : product.stock < 1 ? 'Out of stock' : 'Active';
      return <article className="content-panel artisan-product-card" key={product.id}><ProductThumbnail path={images[0]} title={product.title} /><div className="artisan-product-card-body"><p className="eyebrow">{product.artForm?.name || 'Folk art'}</p><h2>{product.title}</h2><div className="product-meta"><strong>{money(product.price)}</strong><span>{product.stock} in stock</span><span className={`product-status ${label.toLowerCase().replaceAll(' ', '-')}`}>{label}</span></div><p className="muted small">{images.length} image{images.length === 1 ? '' : 's'} · {product.materials || 'Materials not added'}</p><div className="button-row"><Link className="small-button" to={`/artisan/products/${product.id}/edit`}>Edit</Link><button className="text-button" type="button" onClick={() => toggle(product)}>{product.status === 'DRAFT' ? 'Show' : 'Hide'}</button><button className="text-button danger-text" type="button" onClick={() => remove(product)}>Delete</button></div></div></article>;
    })}</div> : <div className="content-panel empty-state"><p className="eyebrow">Your shop starts here</p><h2>{search || status !== 'ALL' ? 'No matching products' : 'No products yet'}</h2><p className="muted">Add an artwork to introduce your craft to buyers.</p><Link className="button button-clay" to="/artisan/products/new">Add your first product</Link></div>}
  </main>;
}

function ProductThumbnail({ path, title }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [path]);
  return path && !failed ? <img className="artisan-product-image" src={photoUrl(path)} alt={title} onError={() => setFailed(true)} /> : <div className="artisan-product-image product-image-empty" role="img" aria-label={`${title} image placeholder`}>✿</div>;
}

const emptyProduct = { title: '', description: '', price: '', stock: 1, artFormId: '', materials: '', dimensions: '', timeToMake: '', status: 'ACTIVE' };

function ProductEditor({ existing = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyProduct);
  const [images, setImages] = useState([]);
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(existing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [currentImages, setCurrentImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  useEffect(() => { api('/art-forms').then(setForms).catch((reason) => setError(reason.message)); }, []);
  useEffect(() => {
    if (!existing) return;
    api('/artisan/dashboard').then((studio) => {
      const product = studio.products?.find((row) => String(row.id) === id);
      if (!product) throw new Error('That product is not in your studio.');
      setForm({ title: product.title, description: product.description, price: product.price, stock: product.stock, artFormId: String(product.artFormId), materials: product.materials || '', dimensions: product.dimensions || '', timeToMake: product.timeToMake || '', status: product.status || 'ACTIVE' });
      setCurrentImages((product.imagePaths || '').split(',').filter(Boolean));
    }).catch((reason) => setError(reason.message)).finally(() => setLoading(false));
  }, [existing, id]);
  useEffect(() => {
    const urls = images.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [images]);
  function field(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  function selectImages(event) {
    const selected = [...(event.target.files || [])]; event.target.value = '';
    if (selected.length > 5) { setError('Choose up to five images at a time.'); return; }
    if (selected.some((file) => file.size > 5 * 1024 * 1024)) { setError('Each product image must be 5 MB or smaller.'); return; }
    setError(''); setImages(selected);
  }
  async function submit(event) {
    event.preventDefault(); setError(''); setSaved(false);
    if (!existing && images.length === 0) { setError('Choose at least one image for your product.'); return; }
    setSaving(true);
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, String(value)));
    images.forEach((file) => body.append('images', file));
    try {
      await api(existing ? `/products/${id}` : '/products', { method: existing ? 'PUT' : 'POST', body });
      if (existing) navigate('/artisan/products', { replace: true });
      else { setForm(emptyProduct); setImages([]); setSaved(true); }
    } catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  }
  if (loading) return <main className="page-wrap artisan-page"><div className="content-panel">Loading product…</div></main>;
  return <main className="page-wrap artisan-page"><header className="page-intro"><p className="eyebrow">Your catalogue</p><h1>{existing ? 'Edit product' : 'Add a product'}</h1><p className="intro-copy">Share the details and images buyers need to choose your handmade work.</p></header>
    {error && <div className="notice notice-error" role="alert">{error}</div>}{saved && <div className="notice notice-success" role="status">Product created. You can add another or return to your catalogue.</div>}
    <form className="content-panel studio-product-form" onSubmit={submit}>
      <div className="form-grid studio-form-grid">
        <label>Product name<input required minLength="3" maxLength="120" value={form.title} onChange={(e) => field('title', e.target.value)} /></label>
        <label>Art form<select required value={form.artFormId} onChange={(e) => field('artFormId', e.target.value)}><option value="">Choose a tradition</option>{forms.map((artForm) => <option key={artForm.id} value={artForm.id}>{artForm.name}</option>)}</select></label>
        <label className="studio-wide-field">Description<textarea required minLength="10" maxLength="2000" rows="5" value={form.description} onChange={(e) => field('description', e.target.value)} placeholder="Describe how this piece was made and what makes it special." /></label>
        <label>Price (₹)<input type="number" min="1" step="1" required value={form.price} onChange={(e) => field('price', e.target.value)} /></label>
        <label>Available stock<input type="number" min="0" step="1" required value={form.stock} onChange={(e) => field('stock', e.target.value)} /></label>
        <label>Materials used<input maxLength="500" value={form.materials} onChange={(e) => field('materials', e.target.value)} placeholder="Natural pigments, handmade paper" /></label>
        <label>Dimensions<input maxLength="120" value={form.dimensions} onChange={(e) => field('dimensions', e.target.value)} placeholder="30 × 40 cm" /></label>
        <label>Time to make<input maxLength="120" value={form.timeToMake} onChange={(e) => field('timeToMake', e.target.value)} placeholder="About 3 days" /></label>
        {existing && <label>Listing visibility<select value={form.status} onChange={(e) => field('status', e.target.value)}><option value="ACTIVE">Visible in shop</option><option value="DRAFT">Hidden (draft)</option></select></label>}
      </div>
      <section className="product-gallery-editor"><h2>Product images</h2><p className="muted">JPG, PNG or WebP · up to 5 MB each · up to 5 images. Selecting new images replaces the current gallery.</p><label className="product-file-picker">Choose images<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={selectImages} /></label>
        <div className="product-gallery-preview">{previews.map((src, index) => <img key={src} src={src} alt={`New product image ${index + 1}`} />)}{!previews.length && currentImages.map((path, index) => <img key={path} src={photoUrl(path)} alt={`${form.title} image ${index + 1}`} />)}</div>
      </section>
      <div className="button-row"><button className="button button-clay" disabled={saving}>{saving ? 'Saving…' : existing ? 'Save changes' : 'Create product'}</button><Link className="button button-outline" to="/artisan/products">Cancel</Link></div>
    </form>
  </main>;
}

const emptyCourse = { title: '', description: '', price: '', artFormId: '', level: 'Beginner', language: 'English', estimatedMinutes: 0, whatYouWillLearn: '', requirements: '' };
function courseReady(course, lessons, thumbnailUrl) {
  return Boolean(thumbnailUrl && Number(course.price) > 0 && lessons.length >= 3 && lessons.every((lesson) => lesson.title?.trim() && lesson.videoUrl?.trim()));
}

function CourseEditor({ existing = false }) {
  const { id } = useParams(); const navigate = useNavigate(); const location = useLocation();
  const { data, error: loadError, busy } = usePortalData('/artisan/dashboard');
  const [forms, setForms] = useState([]); const [course, setCourse] = useState(emptyCourse); const [courseId, setCourseId] = useState(id ? Number(id) : null);
  const [lessons, setLessons] = useState([]); const [thumbnail, setThumbnail] = useState(null); const [thumbnailUrl, setThumbnailUrl] = useState(''); const [step, setStep] = useState(location.state?.step || 1);
  const [kitId, setKitId] = useState(''); const [addedKitLinks, setAddedKitLinks] = useState([]); const [saving, setSaving] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState(location.state?.message || ''); const [loaded, setLoaded] = useState(!existing);
  useEffect(() => { api('/art-forms').then(setForms).catch((reason) => setError(reason.message)); }, []);
  useEffect(() => {
    if (!existing || !data) return;
    const row = data.courses?.find((item) => String(item.id) === id);
    if (!row) { setError('Course not found in your studio.'); setLoaded(true); return; }
    setCourse({ title: row.title, description: row.description, price: row.price, artFormId: String(row.artFormId), level: row.level || 'Beginner', language: row.language || 'English', estimatedMinutes: row.estimatedMinutes || 0, whatYouWillLearn: row.whatYouWillLearn || '', requirements: row.requirements || '' });
    setCourseId(row.id); setLessons(row.lessons || []); setThumbnailUrl(row.thumbnailUrl || ''); setLoaded(true);
  }, [existing, data, id]);
  const selectedCourse = data?.courses?.find((row) => row.id === courseId);
  const hasStudents = Boolean(selectedCourse?.enrollments?.length);
  const canPublish = courseReady(course, lessons, thumbnailUrl);

  async function saveDetails(event) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      const payload = { ...course, price: Number(course.price), artFormId: Number(course.artFormId), estimatedMinutes: Number(course.estimatedMinutes) };
      const saved = courseId ? await api(`/artisan/courses/${courseId}`, { method: 'PUT', body: JSON.stringify(payload) }) : await api('/artisan/courses', { method: 'POST', body: JSON.stringify(payload) });
      const idValue = saved.id || courseId;
      setCourseId(idValue);
      if (thumbnail) { const body = new FormData(); body.append('image', thumbnail); const result = await api(`/artisan/courses/${idValue}/thumbnail`, { method: 'POST', body }); setThumbnailUrl(result.thumbnailUrl); setThumbnail(null); }
      setMessage('Course details saved. Add and save the lessons next.'); setStep(2);
      if (!existing && !id) navigate(`/artisan/courses/${idValue}/edit`, { replace: true, state: { step: 2, message: 'Course draft created. Add and save the lessons next.' } });
    } catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  }
  async function addLesson() {
    if (!courseId) { setError('Save the course details before adding lessons.'); return; }
    try { const row = await api(`/artisan/courses/${courseId}/lessons`, { method: 'POST', body: JSON.stringify({ title: `Lesson ${lessons.length + 1}` }) }); setLessons((old) => [...old, row]); setError(''); }
    catch (reason) { setError(reason.message); }
  }
  function changeLesson(lessonId, key, value) { setLessons((rows) => rows.map((row) => row.id === lessonId ? { ...row, [key]: value } : row)); }
  async function saveLesson(lesson) {
    try { const row = await api(`/artisan/courses/${courseId}/lessons/${lesson.id}`, { method: 'PUT', body: JSON.stringify(lesson) }); setLessons((current) => current.map((item) => item.id === row.id ? row : item)); setMessage('Lesson saved.'); }
    catch (reason) { setError(reason.message); }
  }
  async function uploadVideo(lesson, file) {
    if (!file) return;
    if (file.type !== 'video/mp4') { setError('Choose an MP4 video.'); return; }
    if (file.size > 100 * 1024 * 1024) { setError('Lesson video must be 100 MB or smaller.'); return; }
    const body = new FormData(); body.append('video', file); setError('');
    try { const row = await api(`/artisan/courses/${courseId}/lessons/${lesson.id}/video`, { method: 'POST', body }); setLessons((current) => current.map((item) => item.id === row.id ? row : item)); setMessage('Video uploaded.'); }
    catch (reason) { setError(reason.message); }
  }
  async function deleteLesson(lessonId) {
    if (hasStudents) { setError('This course has learners. Edit the lesson instead of deleting it.'); return; }
    if (!window.confirm('Delete this lesson?')) return;
    try { await api(`/artisan/courses/${courseId}/lessons/${lessonId}`, { method: 'DELETE' }); setLessons((current) => current.filter((item) => item.id !== lessonId)); }
    catch (reason) { setError(reason.message); }
  }
  async function moveLesson(sourceId, targetId) {
    const rows = [...lessons]; const from = rows.findIndex((row) => row.id === sourceId); const to = rows.findIndex((row) => row.id === targetId);
    if (from < 0 || to < 0 || from === to) return;
    const [row] = rows.splice(from, 1); rows.splice(to, 0, row); setLessons(rows);
    try { await api(`/artisan/courses/${courseId}/reorder`, { method: 'PUT', body: JSON.stringify({ lessonIds: rows.map((item) => item.id) }) }); }
    catch (reason) { setError(reason.message); }
  }
  async function linkKit() {
    if (!courseId || !kitId) return;
    try { await api(`/artisan/courses/${courseId}/kits/${kitId}`, { method: 'POST', body: JSON.stringify({ discount: 0.1 }) }); const kit = data?.kits?.find((row) => row.id === Number(kitId)); setAddedKitLinks((rows) => [...rows, { kitId: Number(kitId), kit }]); setKitId(''); setMessage('Kit linked with a 10% course bundle discount.'); }
    catch (reason) { setError(reason.message); }
  }
  async function publish() {
    setSaving(true); setError('');
    try { await api(`/artisan/courses/${courseId}/publish`, { method: 'POST' }); navigate('/artisan/courses'); }
    catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  }
  if (existing && busy && !loaded) return <main className="page-wrap artisan-page"><div className="content-panel">Loading course…</div></main>;
  if (existing && !loaded && loadError) return <main className="page-wrap artisan-page"><div className="notice notice-error">{loadError}</div><Link to="/artisan/courses">← Back to My Courses</Link></main>;
  const currentKitLinks = [...(selectedCourse?.courseKits || []), ...addedKitLinks];
  return <main className="page-wrap artisan-page"><Link className="text-link" to="/artisan/courses">← Back to My Courses</Link><header className="page-intro"><p className="eyebrow">Course builder {courseId ? `· draft #${courseId}` : ''}</p><h1>{existing ? 'Edit course' : 'Create a course'}</h1><p className="intro-copy">Add course details, then build lessons with video links or MP4 uploads.</p></header>
    {(loadError || error) && <div className="notice notice-error" role="alert">{error || loadError}</div>}{message && <div className="notice notice-success" role="status">{message}</div>}
    <div className="course-builder-tabs"><button type="button" className={step === 1 ? 'active' : ''} onClick={() => setStep(1)}>1 · Course details</button><button type="button" className={step === 2 ? 'active' : ''} disabled={!courseId} onClick={() => setStep(2)}>2 · Lessons and kits</button></div>
    {step === 1 && <form className="content-panel form-stack course-builder-details" onSubmit={saveDetails}><label>Course title<input required minLength="3" maxLength="140" value={course.title} onChange={(e) => setCourse({ ...course, title: e.target.value })} /></label><label>Description<textarea required minLength="10" maxLength="2000" rows="4" value={course.description} onChange={(e) => setCourse({ ...course, description: e.target.value })} /></label><div className="two-fields"><label>Level<select value={course.level} onChange={(e) => setCourse({ ...course, level: e.target.value })}>{['Beginner','Intermediate','Advanced'].map((level) => <option key={level}>{level}</option>)}</select></label><label>Language<input required maxLength="50" value={course.language} onChange={(e) => setCourse({ ...course, language: e.target.value })} /></label></div><div className="two-fields"><label>Price (₹)<input required type="number" min="1" step="1" value={course.price} onChange={(e) => setCourse({ ...course, price: e.target.value })} /></label><label>Art form<select required value={course.artFormId} onChange={(e) => setCourse({ ...course, artFormId: e.target.value })}><option value="">Choose a tradition</option>{forms.map((form) => <option key={form.id} value={form.id}>{form.name}</option>)}</select></label></div><label>Estimated minutes<input type="number" min="0" value={course.estimatedMinutes} onChange={(e) => setCourse({ ...course, estimatedMinutes: e.target.value })} /></label><label>What learners will learn<textarea maxLength="3000" value={course.whatYouWillLearn} onChange={(e) => setCourse({ ...course, whatYouWillLearn: e.target.value })} /></label><label>Requirements<textarea maxLength="2000" value={course.requirements} onChange={(e) => setCourse({ ...course, requirements: e.target.value })} /></label><label>Course thumbnail (JPG, PNG or WebP, up to 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const file = e.target.files?.[0]; if (file?.size > 5 * 1024 * 1024) { setError('Course thumbnail must be 5 MB or smaller.'); return; } setError(''); setThumbnail(file || null); }} /></label>{thumbnailUrl && <img className="suggestion-image-preview" src={photoUrl(thumbnailUrl)} alt="Current course thumbnail" />}<div className="button-row"><button className="button button-clay" disabled={saving}>{saving ? 'Saving…' : 'Save details and continue'}</button><Link className="button button-outline" to="/artisan/courses">Cancel</Link></div></form>}
    {step === 2 && <section className="content-panel course-lessons-builder"><div className="section-heading"><div><p className="eyebrow">Lessons</p><h2>{lessons.length} lesson{lessons.length === 1 ? '' : 's'}</h2><p className="muted small">Drag lessons to reorder. Use a YouTube or Vimeo URL, or upload an MP4 up to 100 MB.</p></div><button type="button" className="small-button" onClick={addLesson}>＋ Add lesson</button></div>{hasStudents && <div className="notice">Learners are enrolled. You can edit lessons, but deletion is disabled.</div>}{lessons.length === 0 && <div className="notice">Add at least three lessons to publish this course.</div>}{lessons.map((lesson) => <CourseLessonCard key={lesson.id} lesson={lesson} hasStudents={hasStudents} onChange={changeLesson} onSave={saveLesson} onUpload={uploadVideo} onDelete={deleteLesson} onMove={moveLesson} />)}
      <section className="kit-course-selector"><h3>Recommended materials</h3><p className="muted">Link a kit for a 10% course and kit bundle discount.</p>{currentKitLinks.map((link) => <p key={link.kitId} className="kit-course-linked">✓ {link.kit?.title || `Kit #${link.kitId}`} · 10% off</p>)}<div className="button-row"><select value={kitId} onChange={(e) => setKitId(e.target.value)}><option value="">Choose one of your kits</option>{(data?.kits || []).filter((kit) => !currentKitLinks.some((link) => link.kitId === kit.id)).map((kit) => <option key={kit.id} value={kit.id}>{kit.title}</option>)}</select><button type="button" className="small-button" disabled={!kitId} onClick={linkKit}>Link kit</button></div></section>
      <div className="button-row"><button type="button" className="button button-outline" onClick={() => setStep(1)}>← Course details</button><button type="button" className="button button-clay" disabled={!canPublish || saving} onClick={publish}>{saving ? 'Publishing…' : 'Publish course'}</button></div><p className="muted small">Publishing needs at least 3 saved lessons with videos, a thumbnail and a price.</p>
    </section>}
  </main>;
}

function CourseLessonCard({ lesson, hasStudents, onChange, onSave, onUpload, onDelete, onMove }) {
  let preview = '';
  if (lesson.videoType === 'UPLOAD') preview = photoUrl(lesson.videoUrl);
  else if (lesson.videoType === 'VIMEO') { const videoId = lesson.videoUrl.match(/\d+/)?.[0]; preview = videoId ? `https://player.vimeo.com/video/${videoId}` : ''; }
  else if (lesson.videoUrl.includes('youtu.be/')) preview = `https://www.youtube-nocookie.com/embed/${lesson.videoUrl.split('youtu.be/')[1].split(/[?&]/)[0]}`;
  else preview = lesson.videoUrl.replace('watch?v=', 'embed/');
  return <article className="lesson-builder-card" draggable onDragStart={(event) => event.dataTransfer.setData('text/plain', String(lesson.id))} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); onMove(Number(event.dataTransfer.getData('text/plain')), lesson.id); }}><div className="section-heading compact"><h3>↕ {lesson.title || 'New lesson'}</h3><button type="button" className="text-button danger-text" disabled={hasStudents} onClick={() => onDelete(lesson.id)}>Delete</button></div><div className="two-fields"><label>Lesson title<input required minLength="2" maxLength="120" value={lesson.title} onChange={(e) => onChange(lesson.id, 'title', e.target.value)} /></label><label>Duration (minutes)<input type="number" min="0" value={lesson.durationMinutes || 0} onChange={(e) => onChange(lesson.id, 'durationMinutes', Number(e.target.value))} /></label></div><label>Description<textarea maxLength="1000" value={lesson.description || ''} onChange={(e) => onChange(lesson.id, 'description', e.target.value)} /></label><div className="two-fields"><label>Video type<select value={lesson.videoType || 'YOUTUBE'} onChange={(e) => onChange(lesson.id, 'videoType', e.target.value)}><option>YOUTUBE</option><option>VIMEO</option><option>UPLOAD</option></select></label>{lesson.videoType === 'UPLOAD' ? <label>Upload MP4<input type="file" accept="video/mp4" onChange={(e) => onUpload(lesson, e.target.files?.[0])} /></label> : <label>Video URL<input value={lesson.videoUrl || ''} placeholder="https://youtu.be/..." onChange={(e) => onChange(lesson.id, 'videoUrl', e.target.value)} /></label>}</div><label className="check-row"><input type="checkbox" checked={Boolean(lesson.isFreePreview)} onChange={(e) => onChange(lesson.id, 'isFreePreview', e.target.checked)} /> Free preview</label><label>Notes and resources<textarea maxLength="2000" value={lesson.resourcesText || ''} onChange={(e) => onChange(lesson.id, 'resourcesText', e.target.value)} /></label>{lesson.videoUrl && preview && <div className="lesson-preview">{lesson.videoType === 'UPLOAD' ? <video src={preview} controls /> : <iframe src={preview} title={`${lesson.title} preview`} allow="encrypted-media; picture-in-picture" allowFullScreen />}</div>}<button type="button" className="small-button" onClick={() => onSave(lesson)}>Save lesson</button></article>;
}

export function CoursesPage() {
  const [reload, setReload] = useState(0); const [message, setMessage] = useState(''); const [actionError, setActionError] = useState(''); const [search, setSearch] = useState('');
  const { data, error, busy } = usePortalData(`/artisan/dashboard?courses=${reload}`);
  const courses = (data?.courses || []).filter((course) => `${course.title} ${course.artForm?.name || ''}`.toLowerCase().includes(search.toLowerCase()));
  async function changeStatus(course, status) {
    setMessage(''); setActionError('');
    try {
      await api(`/artisan/courses/${course.id}/${status === 'PUBLISHED' ? 'publish' : 'status'}`, { method: 'POST', ...(status === 'PUBLISHED' ? {} : { body: JSON.stringify({ status }) }) });
      setMessage(`Course ${status.toLowerCase()}.`); setReload((value) => value + 1);
    } catch (reason) { setActionError(reason.message); }
  }
  async function deleteCourse(course) {
    if (!window.confirm(`Delete “${course.title}”? This cannot be undone.`)) return;
    setMessage(''); setActionError('');
    try { await api(`/artisan/courses/${course.id}`, { method: 'DELETE' }); setMessage('Course deleted.'); setReload((value) => value + 1); }
    catch (reason) { setActionError(reason.message); }
  }
  return <main className="page-wrap artisan-page"><header className="page-intro"><p className="eyebrow">Teach your craft</p><h1>My Courses</h1><p className="intro-copy">Create short lessons, share your process and follow learner progress.</p></header>
    <div className="courses-toolbar"><label>Search courses<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Course or art form" /></label><Link className="button button-clay" to="/artisan/courses/new">＋ Create a course</Link></div>
    {(message || actionError || error) && <div className={`notice ${actionError || error ? 'notice-error' : 'notice-success'}`}>{actionError || error || message}</div>}
    {busy && !data ? <div className="content-panel">Loading courses…</div> : courses.length ? <div className="stack-list">{courses.map((course) => {
      const revenue = (course.orderItems || []).reduce((sum, item) => sum + item.artisanEarning, 0);
      return <article className="content-panel course-studio-card" key={course.id}><div className="course-studio-cover"><ProductThumbnail path={course.thumbnailUrl || course.coverPath} title={course.title} /></div><div className="course-studio-details"><div className="section-heading compact"><div><p className="eyebrow">{course.artForm?.name} · {course.lessons?.length || 0} lessons</p><h2>{course.title}</h2></div><span className={`status-pill status-${course.status?.toLowerCase()}`}>{course.status}</span></div><p className="muted course-studio-description">{course.description}</p><div className="course-metrics"><span><strong>{course.enrollments?.length || 0}</strong> students</span><span><strong>{money(revenue)}</strong> net earnings</span><span><strong>—</strong> rating</span></div><p className="muted tiny">Course ratings are not collected yet.</p><div className="button-row"><Link className="small-button" to={`/artisan/courses/${course.id}/edit`}>Edit course</Link><Link className="text-link" to={`/artisan/courses/${course.id}/students`}>Students</Link>{course.status === 'PUBLISHED' && <Link className="text-link" target="_blank" to={`/courses/${course.id}`}>Preview ↗</Link>}{course.status === 'PUBLISHED' ? <button className="text-button" onClick={() => changeStatus(course, 'DRAFT')}>Unpublish</button> : <button className="text-button" onClick={() => changeStatus(course, 'PUBLISHED')}>Publish</button>}{course.status !== 'ARCHIVED' && <button className="text-button" onClick={() => changeStatus(course, 'ARCHIVED')}>Archive</button>}{!course.enrollments?.length && <button className="text-button danger-text" onClick={() => deleteCourse(course)}>Delete</button>}</div></div></article>;
    })}</div> : <div className="content-panel empty-state"><h2>{search ? 'No matching courses' : 'No courses yet'}</h2><p className="muted">Create a short course and teach learners directly from your studio.</p><Link className="button button-clay" to="/artisan/courses/new">Create your first course</Link></div>}
  </main>;
}

export function StudentsPage() {
  const [courseId, setCourseId] = useState('ALL'); const [search, setSearch] = useState('');
  const { data, error, busy } = usePortalData('/artisan/students');
  const rows = (data?.students || []).filter((student) => (courseId === 'ALL' || String(student.courseId) === courseId) && student.name.toLowerCase().includes(search.toLowerCase()));
  return <main className="page-wrap artisan-page"><header className="page-intro"><p className="eyebrow">Learner community</p><h1>Students</h1><p className="intro-copy">See who is learning across all your courses and how they are progressing.</p></header>
    {error && <div className="notice notice-error">{error}</div>}
    <section className="dashboard-stats student-overview-stats"><div><span>Total students</span><strong>{data?.totalStudents || 0}</strong><small>Unique learners enrolled</small></div><div><span>Average progress</span><strong>{data?.averageProgress || 0}%</strong></div><div><span>Completion rate</span><strong>{data?.completionRate || 0}%</strong></div></section>
    <section className="content-panel student-filters"><label>Search learner<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Learner name" /></label><label>Course<select value={courseId} onChange={(e) => setCourseId(e.target.value)}><option value="ALL">All courses</option>{(data?.courses || []).map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label></section>
    {busy && !data ? <div className="content-panel">Loading students…</div> : rows.length ? <div className="content-panel table-scroll"><table className="student-table artisan-students-table"><thead><tr><th>Learner</th><th>Course</th><th>Enrolled</th><th>Progress</th><th>Last active</th><th>Completed</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.name}</td><td>{row.courseTitle}</td><td>{new Date(row.enrolledAt).toLocaleDateString()}</td><td><div className="student-progress"><span>{row.progressPercent}%</span><i><b style={{ width: `${row.progressPercent}%` }} /></i></div><small>{row.lessonsCompleted}/{row.lessonCount} lessons</small></td><td>{row.lastAccessedAt ? new Date(row.lastAccessedAt).toLocaleDateString() : 'Not started'}</td><td><span className={`product-status ${row.completed ? '' : 'draft'}`}>{row.completed ? 'Yes' : 'No'}</span></td></tr>)}</tbody></table></div> : <div className="content-panel empty-state"><h2>{search || courseId !== 'ALL' ? 'No learners match these filters' : 'No students yet'}</h2><p className="muted">Enrolled learners will appear here when someone joins one of your courses.</p></div>}
  </main>;
}

export function CourseStudentsPage() {
  const { courseId } = useParams(); const { data, error, busy } = usePortalData(`/artisan/courses/${courseId}/students`); const [search, setSearch] = useState('');
  const rows = (data?.students || []).filter((student) => `${student.name} ${student.email}`.toLowerCase().includes(search.toLowerCase()));
  function exportCsv() {
    const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const csv = [['Name','Email','Enrolled','Progress','Lessons complete','Last active','Completed'], ...rows.map((row) => [row.name,row.email,new Date(row.enrolledAt).toISOString(),`${row.progressPercent}%`,`${row.lessonsCompleted}/${row.lessonCount}`,row.lastAccessedAt ? new Date(row.lastAccessedAt).toISOString() : '',row.completed ? 'Yes' : 'No'])].map((line) => line.map(quote).join(',')).join('\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); link.download = `course-${courseId}-students.csv`; link.click(); URL.revokeObjectURL(link.href);
  }
  return <main className="page-wrap artisan-page"><Link className="text-link" to="/artisan/courses">← Back to My Courses</Link><header className="page-intro"><p className="eyebrow">Learner progress</p><h1>Course students</h1><p className="intro-copy">Review learner progress for this course and export the list.</p></header>{error && <div className="notice notice-error">{error}</div>}
    <section className="dashboard-stats student-overview-stats"><div><span>Total students</span><strong>{data?.totalStudents || 0}</strong></div><div><span>Average progress</span><strong>{data?.averageProgress || 0}%</strong></div><div><span>Completion rate</span><strong>{data?.completionRate || 0}%</strong></div></section>
    <div className="student-filters"><label>Search learners<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or email" /></label><button className="small-button" type="button" onClick={exportCsv} disabled={!rows.length}>Export CSV</button></div>
    {busy && !data ? <div className="content-panel">Loading learners…</div> : rows.length ? <div className="content-panel table-scroll"><table className="student-table artisan-students-table"><thead><tr><th>Learner</th><th>Enrolled</th><th>Progress</th><th>Last active</th><th>Completed</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.name}<br /><small>{row.email}</small></td><td>{new Date(row.enrolledAt).toLocaleDateString()}</td><td>{row.progressPercent}% · {row.lessonsCompleted}/{row.lessonCount} lessons</td><td>{row.lastAccessedAt ? new Date(row.lastAccessedAt).toLocaleDateString() : 'Not started'}</td><td>{row.completed ? 'Yes' : 'No'}</td></tr>)}</tbody></table></div> : <div className="content-panel empty-state"><h2>No learners match this search</h2></div>}
  </main>;
}

export function SuggestPage() {
  const [suggestions, setSuggestions] = useState([]); const [busy, setBusy] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [image, setImage] = useState(null); const [preview, setPreview] = useState('');
  const [form, setForm] = useState({ name: '', stateRegion: '', description: '', rationale: '', referenceUrl: '' });
  useEffect(() => { api('/artisan/art-form-suggestions').then(setSuggestions).catch((reason) => setError(reason.message)).finally(() => setBusy(false)); }, []);
  useEffect(() => { if (!image) { setPreview(''); return undefined; } const url = URL.createObjectURL(image); setPreview(url); return () => URL.revokeObjectURL(url); }, [image]);
  function field(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    const body = new FormData(); Object.entries(form).forEach(([key, value]) => body.append(key, value)); if (image) body.append('image', image);
    try { const row = await api('/art-form-suggestions', { method: 'POST', body }); setSuggestions((current) => [row, ...current]); setForm({ name: '', stateRegion: '', description: '', rationale: '', referenceUrl: '' }); setImage(null); setMessage('Your suggestion has been sent to the admin team for review.'); }
    catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  }
  function selectImage(event) { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (!['image/jpeg','image/png','image/webp'].includes(file.type)) { setError('Choose a JPG, PNG or WebP image.'); return; } if (file.size > 5 * 1024 * 1024) { setError('Reference image must be 5 MB or smaller.'); return; } setError(''); setImage(file); }
  return <main className="page-wrap artisan-page"><header className="page-intro"><p className="eyebrow">Keep traditions visible</p><h1>Suggest an art form</h1><p className="intro-copy">Share a folk tradition that should be discovered, learned and supported on KalaSetu.</p></header>
    {error && <div className="notice notice-error" role="alert">{error}</div>}{message && <div className="notice notice-success" role="status">{message}</div>}
    <form className="content-panel suggestion-form" onSubmit={submit}><div className="form-grid studio-form-grid"><label>Art form name<input required minLength="3" maxLength="100" value={form.name} onChange={(e) => field('name', e.target.value)} /></label><label>State / region<input required minLength="2" maxLength="160" value={form.stateRegion} onChange={(e) => field('stateRegion', e.target.value)} /></label><label className="studio-wide-field">Short description<textarea required minLength="20" maxLength="1200" rows="4" value={form.description} onChange={(e) => field('description', e.target.value)} placeholder="What is this art form and where is it practiced?" /></label><label className="studio-wide-field">Why does it matter?<textarea required minLength="10" maxLength="1200" rows="4" value={form.rationale} onChange={(e) => field('rationale', e.target.value)} placeholder="Share why buyers and learners should know about it." /></label><label className="studio-wide-field">Reference link (optional)<input type="url" maxLength="500" value={form.referenceUrl} onChange={(e) => field('referenceUrl', e.target.value)} placeholder="https://example.org/art-form" /></label><label className="studio-wide-field">Reference image (optional, up to 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectImage} /></label>{preview && <img className="suggestion-image-preview" src={preview} alt="Reference image preview" />}</div><button className="button button-clay" disabled={saving}>{saving ? 'Sending…' : 'Submit suggestion'}</button></form>
    <section className="content-panel"><p className="eyebrow">Your submissions</p><h2>Suggestion history</h2>{busy ? <p className="muted">Loading suggestions…</p> : suggestions.length ? <div className="suggestion-list">{suggestions.map((row) => <article key={row.id}><div><strong>{row.name}</strong><span>{row.stateRegion} · submitted {new Date(row.createdAt).toLocaleDateString()}</span>{row.referenceUrl && <a className="text-link" href={row.referenceUrl} target="_blank" rel="noreferrer">Reference ↗</a>}{row.imagePath && <img src={photoUrl(row.imagePath)} alt={`${row.name} reference`} />}</div><span className={`status-pill status-${row.status.toLowerCase()}`}>{row.status.toLowerCase()}</span></article>)}</div> : <p className="muted">Your previous suggestions will appear here.</p>}</section>
  </main>;
}

export function ProductNewPage() {
  return <ProductEditor />;
}

export function ProductEditPage() {
  return <ProductEditor existing />;
}

export function CourseNewPage() {
  return <CourseEditor />;
}

export function CourseEditPage() {
  return <CourseEditor existing />;
}

export function KitsPage() {
  const [reload, setReload] = useState(0); const [message, setMessage] = useState(''); const [actionError, setActionError] = useState('');
  const { data, error, busy } = usePortalData(`/artisan/dashboard?kits=${reload}`);
  async function deleteKit(kit) {
    if (!window.confirm(`Delete “${kit.title}”? This cannot be undone.`)) return;
    setMessage(''); setActionError('');
    try { await api(`/artisan/kits/${kit.id}`, { method: 'DELETE' }); setMessage('Kit deleted.'); setReload((value) => value + 1); }
    catch (reason) { setActionError(reason.message); }
  }
  return <main className="page-wrap artisan-page"><header className="page-intro"><p className="eyebrow">Materials and starter kits</p><h1>My Kits</h1><p className="intro-copy">Manage your materials and pair each kit with the courses that use it.</p></header>
    <div className="section-heading"><span /> <Link className="button button-clay" to="/artisan/kits/new">＋ Add a kit</Link></div>
    {message && <div className="notice notice-success">{message}</div>}{(error || actionError) && <div className="notice notice-error">{actionError || error}</div>}
    {busy && !data ? <div className="content-panel">Loading kits…</div> : data?.kits?.length ? <div className="artisan-product-grid">{data.kits.map((kit) => <article className="content-panel artisan-product-card" key={kit.id}><ProductThumbnail path={kit.imagePath} title={kit.title} /><div className="artisan-product-card-body"><p className="eyebrow">{kit.artForm?.name || 'Materials kit'}</p><h2>{kit.title}</h2><div className="product-meta"><strong>{money(kit.price)}</strong><span>{kit.stock} in stock</span></div><p className="muted small">{kit.materials}</p><p className="kit-course-links"><strong>Linked courses</strong><br />{kit.courseKits?.length ? kit.courseKits.map((link) => link.course?.title).filter(Boolean).join(', ') : 'No course links yet'}</p><div className="button-row"><Link className="small-button" to={`/artisan/kits/${kit.id}/edit`}>Edit</Link><button className="text-button danger-text" type="button" onClick={() => deleteKit(kit)}>Delete</button></div></div></article>)}</div> : <div className="content-panel empty-state"><h2>No kits yet</h2><p className="muted">Create a materials kit and link it to a course for a bundle offer.</p><Link className="button button-clay" to="/artisan/kits/new">Add your first kit</Link></div>}
  </main>;
}

export function KitNewPage() {
  return <KitEditor />;
}

export function KitEditPage() {
  return <KitEditor existing />;
}

function KitEditor({ existing = false }) {
  const { id } = useParams(); const navigate = useNavigate();
  const { data, error: loadError, busy } = usePortalData('/artisan/dashboard');
  const [forms, setForms] = useState([]); const [kit, setKit] = useState({ title: '', description: '', materials: '', price: '', stock: 10, artFormId: '', courseIds: [] });
  const [image, setImage] = useState(null); const [preview, setPreview] = useState(''); const [currentImage, setCurrentImage] = useState(''); const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(!existing);
  useEffect(() => { api('/art-forms').then(setForms).catch((reason) => setError(reason.message)); }, []);
  useEffect(() => {
    if (!existing || !data) return;
    const current = data.kits?.find((row) => String(row.id) === id);
    if (!current) { setError('That kit is not in your studio.'); setLoaded(true); return; }
    setKit({ title: current.title, description: current.description, materials: current.materials, price: current.price, stock: current.stock, artFormId: String(current.artFormId), courseIds: current.courseKits?.map((link) => link.courseId) || [] });
    setCurrentImage(current.imagePath || ''); setLoaded(true);
  }, [existing, data, id]);
  useEffect(() => { if (!image) { setPreview(''); return undefined; } const url = URL.createObjectURL(image); setPreview(url); return () => URL.revokeObjectURL(url); }, [image]);
  function field(key, value) { setKit((current) => ({ ...current, [key]: value })); }
  function chooseImage(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Choose a JPG, PNG or WebP kit image.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('Kit image must be 5 MB or smaller.'); return; }
    setError(''); setImage(file);
  }
  function toggleCourse(courseId) {
    setKit((current) => ({ ...current, courseIds: current.courseIds.includes(courseId) ? current.courseIds.filter((idValue) => idValue !== courseId) : [...current.courseIds, courseId] }));
  }
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError('');
    const body = new FormData();
    Object.entries(kit).forEach(([key, value]) => body.append(key, key === 'courseIds' ? JSON.stringify(value) : String(value)));
    if (image) body.append('image', image);
    try {
      await api(existing ? `/artisan/kits/${id}` : '/artisan/kits', { method: existing ? 'PUT' : 'POST', body });
      navigate('/artisan/kits', { replace: true });
    } catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  }
  if (busy && !loaded) return <main className="page-wrap artisan-page"><div className="content-panel">Loading kit…</div></main>;
  const courses = data?.courses || [];
  return <main className="page-wrap artisan-page"><header className="page-intro"><p className="eyebrow">Materials and starter kits</p><h1>{existing ? 'Edit kit' : 'Add a kit'}</h1><p className="intro-copy">List the materials learners need and link your kit to the courses it supports.</p></header>
    {(loadError || error) && <div className="notice notice-error" role="alert">{error || loadError}</div>}
    <form className="content-panel studio-product-form" onSubmit={submit}><div className="form-grid studio-form-grid">
      <label>Kit name<input required minLength="3" maxLength="140" value={kit.title} onChange={(e) => field('title', e.target.value)} /></label>
      <label>Art form<select required value={kit.artFormId} onChange={(e) => field('artFormId', e.target.value)}><option value="">Choose an art form</option>{forms.map((form) => <option key={form.id} value={form.id}>{form.name}</option>)}</select></label>
      <label className="studio-wide-field">Description<textarea required minLength="10" maxLength="1500" rows="4" value={kit.description} onChange={(e) => field('description', e.target.value)} placeholder="What can a learner make with this kit?" /></label>
      <label className="studio-wide-field">Materials included<textarea required minLength="3" maxLength="1500" rows="3" value={kit.materials} onChange={(e) => field('materials', e.target.value)} placeholder="Pigments, handmade paper, brush set…" /></label>
      <label>Price (₹)<input type="number" min="1" step="1" required value={kit.price} onChange={(e) => field('price', e.target.value)} /></label>
      <label>Available stock<input type="number" min="0" step="1" required value={kit.stock} onChange={(e) => field('stock', e.target.value)} /></label>
    </div>
    <section className="product-gallery-editor"><h2>Kit image</h2><p className="muted">Optional JPG, PNG or WebP image, up to 5 MB.</p><label className="product-file-picker">Choose image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage} /></label>{(preview || currentImage) && <div className="kit-image-preview"><img src={preview || photoUrl(currentImage)} alt="Kit preview" /></div>}</section>
    <section className="kit-course-selector"><h2>Link to courses</h2><p className="muted">Learners see this kit recommendation on the selected course pages. Linked bundles use the standard 10% discount.</p>{courses.length ? <div className="kit-course-options">{courses.map((course) => <label key={course.id}><input type="checkbox" checked={kit.courseIds.includes(course.id)} onChange={() => toggleCourse(course.id)} /><span><strong>{course.title}</strong><small>{course.status?.toLowerCase() || 'draft'}</small></span></label>)}</div> : <p className="notice">Create a course first to add course links.</p>}</section>
    <div className="button-row"><button className="button button-clay" disabled={saving}>{saving ? 'Saving…' : existing ? 'Save kit' : 'Create kit'}</button><Link className="button button-outline" to="/artisan/kits">Cancel</Link></div></form>
  </main>;
}

export function OrdersPage() {
  const [status, setStatus] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [query, setQuery] = useState('');
  const params = new URLSearchParams({ status, from, to, q: query.trim() });
  const { data: fetchedOrders, error, busy } = usePortalData(`/artisan/orders?${params.toString()}`);
  const data = fetchedOrders || [];
  return <main className="page-wrap artisan-page"><header className="page-intro"><p className="eyebrow">Fulfilment</p><h1>Orders</h1><p className="intro-copy">Track purchases that include your work. Course enrollments are shown separately from items that need shipping.</p></header>
    {error && <div className="notice notice-error">{error}</div>}
    <section className="content-panel order-filters"><label>Search order ID<input type="search" inputMode="numeric" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. 104" /></label><label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{['PLACED','PACKED','SHIPPED','DELIVERED'].map((value) => <option key={value}>{value}</option>)}</select></label><label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></section>
    {busy && !data.length ? <div className="content-panel">Loading orders…</div> : data.length ? <div className="content-panel table-scroll"><table className="student-table artisan-orders-table"><thead><tr><th>Order</th><th>Date</th><th>Buyer</th><th>Item(s)</th><th>Amount</th><th>Payment</th><th>Status</th><th></th></tr></thead><tbody>{data.map((order) => {
      const physical = order.items.some((item) => item.productId || item.kitId);
      const itemAmount = order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      return <tr key={order.id}><td>#{order.id}</td><td>{new Date(order.createdAt).toLocaleDateString()}</td><td>{order.user?.name?.split(/\s+/)[0] || 'Buyer'}{order.shippingCity ? <><br /><span className="muted small">{order.shippingCity}</span></> : null}</td><td>{order.items.map((item) => <div className="order-table-item" key={item.id}><span>{item.type === 'COURSE' ? 'Course enrollment' : item.titleSnapshot}</span>{item.type !== 'COURSE' && <small>× {item.quantity}</small>}</div>)}</td><td>{money(itemAmount)}</td><td><span className={`product-status payment-status ${order.paymentStatus.toLowerCase()}`}>{order.paymentStatus.toLowerCase()}</span></td><td><span className="status-pill">{order.status.toLowerCase()}</span>{!physical && <small className="course-only-note">No shipping needed</small>}</td><td><Link className="text-link" to={`/artisan/orders/${order.id}`}>Details →</Link></td></tr>;
    })}</tbody></table></div> : <div className="content-panel empty-state"><h2>No orders found</h2><p className="muted">Try clearing a filter or check back when a buyer places an order.</p></div>}
  </main>;
}

export function OrderDetailPage() {
  const { id } = useParams(); const [reload, setReload] = useState(0); const [status, setStatus] = useState(''); const [trackingNote, setTrackingNote] = useState(''); const [saving, setSaving] = useState(false); const [message, setMessage] = useState(''); const [actionError, setActionError] = useState('');
  const { data: order, error, busy } = usePortalData(`/artisan/orders/${id}?refresh=${reload}`);
  useEffect(() => { if (order) { setStatus(order.status); setTrackingNote(order.trackingNote || ''); } }, [order]);
  async function updateStatus(event) {
    event.preventDefault(); setSaving(true); setMessage(''); setActionError('');
    try { await api(`/artisan/orders/${id}/fulfillment`, { method: 'PATCH', body: JSON.stringify({ status, trackingNote }) }); setMessage('Order status updated.'); setReload((value) => value + 1); }
    catch (reason) { setActionError(reason.message); }
    finally { setSaving(false); }
  }
  if (busy && !order) return <main className="page-wrap artisan-page"><div className="content-panel">Loading order…</div></main>;
  if (error || !order) return <main className="page-wrap artisan-page"><div className="notice notice-error">{error || 'Order not found.'}</div><Link to="/artisan/orders">← Back to Orders</Link></main>;
  const physical = order.items.some((item) => item.productId || item.kitId);
  const sellerTotal = order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const steps = ['PLACED','PACKED','SHIPPED','DELIVERED'];
  const timeline = order.statusEvents?.length ? order.statusEvents : [{ status: 'PLACED', note: 'Order placed', createdAt: order.createdAt }];
  return <main className="page-wrap artisan-page"><Link className="text-link" to="/artisan/orders">← Back to Orders</Link><header className="page-intro"><p className="eyebrow">Order #{order.id}</p><h1>Order details</h1><p className="intro-copy">Placed {new Date(order.createdAt).toLocaleString()} · {order.paymentStatus.toLowerCase()}</p></header>
    {(message || actionError) && <div className={`notice ${actionError ? 'notice-error' : 'notice-success'}`} role="status">{actionError || message}</div>}
    <div className="order-detail-columns"><section className="content-panel"><p className="eyebrow">Items in your sale</p><h2>Order items</h2>{order.items.map((item) => <article className="order-detail-item" key={item.id}><div><strong>{item.type === 'COURSE' ? `Course enrollment: ${item.titleSnapshot}` : item.titleSnapshot}</strong><p className="muted small">{item.type === 'COURSE' ? 'Digital access · no shipping required' : `Quantity ${item.quantity}`}</p></div><strong>{money(item.unitPrice * item.quantity)}</strong></article>)}<div className="summary-total"><span>Your items total</span><strong>{money(sellerTotal)}</strong></div></section>
      <section className="content-panel"><p className="eyebrow">Buyer</p><h2>{order.shippingName || order.user?.name || 'Buyer'}</h2><p className="muted">{order.user?.email}</p>{order.paymentStatus === 'PAID' && order.shippingAddress ? <div className="shipping-address"><h3>Delivery address</h3><p>{order.shippingAddress}<br />{order.shippingCity}, {order.shippingState} {order.shippingPostalCode}</p>{order.shippingPhone && <p>Phone: {order.shippingPhone}</p>}</div> : <p className="muted">Shipping details appear after payment is confirmed.</p>}</section></div>
    <section className="content-panel order-timeline-panel"><p className="eyebrow">Progress</p><h2>Order timeline</h2><ol className="order-timeline">{timeline.map((event) => <li key={event.id || `${event.status}-${event.createdAt}`} className={steps.indexOf(event.status) <= steps.indexOf(order.status) ? 'complete' : ''}><span className="timeline-dot" /><div><strong>{event.status.toLowerCase()}</strong><p>{event.note || 'Status updated'}</p><small>{new Date(event.createdAt).toLocaleString()}</small></div></li>)}</ol>{order.trackingNote && <p className="tracking-note"><strong>Latest tracking note:</strong> {order.trackingNote}</p>}</section>
    {physical && order.paymentStatus === 'PAID' && order.status !== 'DELIVERED' && <form className="content-panel fulfillment-form" onSubmit={updateStatus}><p className="eyebrow">Fulfilment</p><h2>Update shipping status</h2><div className="fulfillment-fields"><label>New status<select value={status} onChange={(e) => setStatus(e.target.value)}>{steps.map((step) => <option key={step} value={step} disabled={steps.indexOf(step) < steps.indexOf(order.status)}>{step[0] + step.slice(1).toLowerCase()}</option>)}</select></label><label>Tracking note (optional)<input maxLength="500" value={trackingNote} onChange={(e) => setTrackingNote(e.target.value)} placeholder="Courier name or tracking reference" /></label></div><button className="button button-clay" disabled={saving || status === order.status}>{saving ? 'Saving…' : 'Save fulfilment update'}</button></form>}
  </main>;
}

export function EarningsPage() {
  const [reload, setReload] = useState(0); const [type, setType] = useState('ALL'); const [amount, setAmount] = useState(''); const [message, setMessage] = useState(''); const [actionError, setActionError] = useState(''); const [saving, setSaving] = useState(false);
  const { data, error, busy } = usePortalData(`/artisan/earnings?refresh=${reload}`);
  async function requestPayout(event) {
    event.preventDefault(); setSaving(true); setMessage(''); setActionError('');
    try { await api('/artisan/payouts', { method: 'POST', body: JSON.stringify({ amount: Number(amount) }) }); setMessage('Payout request submitted. It is recorded as pending in this demo.'); setAmount(''); setReload((value) => value + 1); }
    catch (reason) { setActionError(reason.message); }
    finally { setSaving(false); }
  }
  if (busy && !data) return <main className="page-wrap artisan-page"><div className="content-panel">Loading earnings…</div></main>;
  if (error || !data) return <main className="page-wrap artisan-page"><div className="notice notice-error">{error || 'Earnings could not be loaded.'}</div></main>;
  const transactions = (data.transactions || []).filter((row) => type === 'ALL' || row.type.toUpperCase() === type);
  const monthly = data.monthly || []; const max = Math.max(1, ...monthly.map((month) => month.total));
  return <main className="page-wrap artisan-page"><header className="page-intro"><p className="eyebrow">Your studio finances</p><h1>Earnings</h1><p className="intro-copy">See your sales, KalaSetu commission and the amount available to request.</p></header>
    {(message || actionError) && <div className={`notice ${actionError ? 'notice-error' : 'notice-success'}`} role="status">{actionError || message}</div>}
    <section className="dashboard-stats earnings-stats"><div><span>Gross sales</span><strong>{money(data.grossSales)}</strong></div><div><span>Platform commission</span><strong>{money(data.commission)}</strong><small>Based on commission saved with each sale</small></div><div><span>Net earnings</span><strong>{money(data.netEarnings)}</strong></div><div><span>Paid out</span><strong>{money(data.paidOut)}</strong></div><div><span>Available balance</span><strong>{money(data.availableBalance)}</strong></div></section>
    <section className="content-panel earnings-chart"><p className="eyebrow">Last six months</p><h2>Net earnings by month</h2><svg viewBox="0 0 660 210" role="img" aria-label="Bar chart of monthly net earnings"><line x1="35" y1="175" x2="640" y2="175" stroke="#d8c9b7" />{monthly.map((month, index) => { const barHeight = Math.max(3, month.total / max * 130); const x = 55 + index * 98; return <g key={`${month.year}-${month.label}`}><rect x={x} y={175 - barHeight} width="48" height={barHeight} rx="7" fill="#b85c42" /><text x={x + 24} y="196" textAnchor="middle">{month.label}</text><text x={x + 24} y={Math.max(20, 163 - barHeight)} textAnchor="middle" className="chart-value">{Math.round(month.total)}</text></g>; })}</svg></section>
    <section className="content-panel"><div className="section-heading"><div><p className="eyebrow">Sales record</p><h2>Transactions</h2></div><label className="earnings-type-filter">Type<select value={type} onChange={(e) => setType(e.target.value)}><option value="ALL">All types</option><option value="PRODUCT">Products</option><option value="COURSE">Courses</option><option value="KIT">Kits</option></select></label></div>
      {transactions.length ? <div className="table-scroll"><table className="student-table artisan-orders-table"><thead><tr><th>Date</th><th>Type</th><th>Item</th><th>Gross</th><th>Commission</th><th>Net</th></tr></thead><tbody>{transactions.map((row) => <tr key={row.id}><td>{new Date(row.date).toLocaleDateString()}</td><td>{row.type}</td><td>{row.title}<br /><span className="muted small">Order #{row.orderId}</span></td><td>{money(row.gross)}</td><td>{money(row.commission)}</td><td><strong>{money(row.net)}</strong></td></tr>)}</tbody></table></div> : <p className="muted">Paid sales will appear here once you make a sale.</p>}
    </section>
    <div className="order-detail-columns"><form className="content-panel payout-form" onSubmit={requestPayout}><p className="eyebrow">Mock payout</p><h2>Request a payout</h2><p className="muted">This demo records a request only; no money is transferred.</p><label>Amount (₹)<input type="number" required min="1" step="0.01" max={data.availableBalance} value={amount} onChange={(e) => setAmount(e.target.value)} /></label><button className="button button-clay" disabled={saving || data.availableBalance < 1}>{saving ? 'Submitting…' : 'Request payout'}</button></form>
      <section className="content-panel"><p className="eyebrow">History</p><h2>Payout requests</h2>{data.payouts?.length ? <div className="studio-list">{data.payouts.map((payout) => <article key={payout.id}><div><strong>{money(payout.amount)}</strong><span>{new Date(payout.createdAt).toLocaleDateString()}</span></div><span className="status-pill">{payout.status.toLowerCase()}</span></article>)}</div> : <p className="muted">No payout requests yet.</p>}</section></div>
  </main>;
}

export function NotFoundPage() {
  return <PortalPage title="Page not found" subtitle="That artisan portal page does not exist." detail="Use the portal menu to open a page, or return to your dashboard." links={[{ label: 'Dashboard', to: '/artisan/dashboard' }]} />;
}
