require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { PrismaClient } = require('../generated/prisma-kalasetu');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

// Seed is repeatable: existing users and catalog records are updated in place.
async function main() {
  const passwordHash = await bcrypt.hash('KalaSetu123!', 10);
  const admin = await prisma.user.upsert({ where: { email: 'admin@kalasetu.in' }, update: {}, create: { name: 'KalaSetu Admin', email: 'admin@kalasetu.in', passwordHash, role: 'ADMIN' } });
  void admin;

  const forms = [
    { slug: 'madhubani', name: 'Madhubani', stateRegion: 'Mithila, Bihar', history: 'A painting tradition from the Mithila region, passed through generations and often made for ceremonies and celebrations.', motifs: 'Fish, lotus, peacocks and paired lines signify abundance, love and protection.', symbolism: 'Nature and daily life are filled with auspicious meaning; empty spaces are traditionally filled with patterns.', processSteps: 'Prepare handmade or paper surface; sketch with fine lines; fill forms with natural or vivid colours; finish with borders.', galleryPaths: '/uploads/seed/madhubani-museum.jpg,/uploads/seed/madhubani-artwork.jpg,/uploads/seed/madhubani-gallery.jpg' },
    { slug: 'warli', name: 'Warli', stateRegion: 'Palghar district, Maharashtra', history: 'Warli painting is practiced by Adivasi communities and is known for its rhythmic scenes of village life.', motifs: 'Circles, triangles and squares form people, animals, trees and the tarpa dance.', symbolism: 'The circle evokes the sun and moon; triangles draw from mountains and trees; the central square marks a sacred space.', processSteps: 'Coat a wall or board with an earthy base; prepare white rice paste; draw geometric figures; build a scene with repeated lines.', galleryPaths: '/uploads/seed/warli-painting.jpg,/uploads/seed/warli-village.jpg,/uploads/seed/warli-dance.jpg' },
    { slug: 'pattachitra', name: 'Pattachitra', stateRegion: 'Odisha and West Bengal', history: 'Pattachitra means painting on cloth and includes detailed narrative traditions associated with temple culture.', motifs: 'Jagannath stories, floral borders, scroll narratives and finely ornamented figures.', symbolism: 'Careful line work and vivid colour carry devotional stories and regional memory.', processSteps: 'Prepare cloth with chalk and gum; polish the surface; outline figures; add mineral colours and fine details; seal the painting.', galleryPaths: '/uploads/seed/pattachitra-jagannath.jpg,/uploads/seed/pattachitra-narrative.jpg,/uploads/seed/pattachitra-panel.jpg' },
    { slug: 'bidri', name: 'Bidriware', stateRegion: 'Bidar, Karnataka', history: 'Bidriware is a metal inlay craft associated with Bidar, combining darkened alloy with shining silver patterns.', motifs: 'Vines, flowers, geometric borders and Persian-influenced designs.', symbolism: 'The contrast of silver against black metal highlights precision, patience and a long Deccan craft history.', processSteps: 'Cast and file the alloy object; engrave a pattern; inlay silver wire; smooth the surface; apply the soil-based darkening finish.', galleryPaths: '/uploads/seed/bidri-vases.jpg,/uploads/seed/bidri-ewer.jpg,/uploads/seed/bidri-crafts.jpg' },
  ];
  // These additional entries intentionally mark GI details as unverified until
  // an administrator checks the exact registered name in the official registry.
  const moreForms = [
    ['kalamkari','Kalamkari','Andhra Pradesh','Andhra Pradesh','A hand-painted and block-printed textile tradition with important centres around Srikalahasti and Machilipatnam.','Narrative figures, vines, flowers and borders appear in cloth panels and garments.','Stories and natural forms connect devotional subjects with everyday textile use.','Prepare and mordant cotton; draw or print outlines; apply dyes in stages; wash and finish.','cotton cloth, mordants, dyes, kalam (pen), wooden blocks'],
    ['phulkari','Phulkari','Punjab','Punjab','Punjabi embroidery traditionally worked on shawls and garments, often made for family and community occasions.','Geometric flower forms and repeated stitches create large, bright fields.','The name evokes flower work; motifs carry personal and regional meaning that varies by maker.','Prepare the base cloth; transfer or plan the design; embroider from the reverse with counted stitches; finish the edges.','handspun cotton cloth, silk floss, embroidery needle'],
    ['gond','Gond painting','Madhya Pradesh','Central India','A contemporary painting practice associated with Gond artists and their visual storytelling traditions.','Animals, plants and figures filled with dots, dashes and fine patterning.','Living beings and the natural world are represented through an individual artist’s visual language.','Sketch a subject; outline it; fill shapes with repeated lines, dots and colour; add final details.','paper or canvas, pens, brushes, paints'],
    ['tanjore-painting','Tanjore painting','Tamil Nadu','Thanjavur, Tamil Nadu','A South Indian panel-painting tradition known for devotional subjects and richly ornamented surfaces.','Central figures, arches, patterned garments and raised decorative details.','Gold-coloured surfaces and iconic compositions emphasize sacred subjects.','Prepare a wooden panel; draw the composition; build relief details; apply colour and foil; add finishing work.','wood panel, cloth, chalk paste, pigments, foil, brushes'],
    ['pichwai','Pichwai','Rajasthan','Nathdwara, Rajasthan','Large devotional cloth paintings associated with the temple traditions of Nathdwara.','Lotus ponds, cows, peacocks and scenes connected with Shrinathji.','The paintings are made for worship settings and festival displays; imagery changes with the occasion.','Prepare and stretch cloth; sketch the scene; paint background and figures; add fine ornaments and borders.','cotton cloth, natural or mineral pigments, brushes'],
    ['kantha','Kantha','West Bengal','Bengal','An embroidered textile tradition in Bengal that reuses layered cloth and develops patterns through running stitches.','Floral, animal, household and narrative designs stitched into quilts and cloths.','Stitching turns practical cloth layers into objects carrying memory and personal expression.','Layer cotton cloth; plan a motif; quilt and embroider with running stitches; bind the edges.','reused cotton cloth, cotton thread, needles'],
    ['blue-pottery','Jaipur Blue Pottery','Rajasthan','Jaipur, Rajasthan','A glazed decorative pottery tradition practiced in Jaipur, noted for blue and turquoise designs on pale surfaces.','Floral vines, birds and geometric patterns painted on bowls, tiles and vessels.','The cobalt palette and detailed ornament distinguish the Jaipur craft tradition.','Prepare the quartz-based body; shape and dry; apply a white glaze; paint designs; glaze-fire the object.','quartz, glass, multani mitti, glaze, cobalt pigments'],
    ['dhokra','Dhokra metal casting','Chhattisgarh and Odisha','Central and eastern India','A family of traditional lost-wax metal casting practices found in several regions of India.','Human and animal figures, ritual objects and openwork forms.','Small figures often draw on community life and local visual traditions; forms vary by region.','Model a wax figure; build a clay mould; melt wax out; pour molten metal; break the mould and finish.','beeswax, clay, metal alloy, charcoal'],
    ['channapatna-toys','Channapatna toys','Karnataka','Channapatna, Karnataka','Turned and lacquered wooden toys made in and around Channapatna.','Bright rings, beads, animals, rattles and simple geometric toy forms.','Playful colour and smooth rounded shapes are central to the toy-making tradition.','Season and turn wood; shape on a lathe; apply coloured lacquer; polish and assemble.','softwood, natural lacquer, dyes, lathe tools'],
    ['chikankari','Chikankari','Uttar Pradesh','Lucknow, Uttar Pradesh','A fine whitework embroidery tradition associated with Lucknow and surrounding communities.','Floral sprays, creepers and delicate shadow work on light fabrics.','Subtle stitch texture and pattern are valued over heavy ornament.','Trace a pattern; stretch fabric; embroider with selected stitches; wash and finish.','cotton or muslin, thread, needle, wooden printing block'],
    ['cheriyal-scrolls','Cheriyal scroll painting','Telangana','Cheriyal, Telangana','A narrative scroll-painting tradition from Telangana, historically used to tell stories to village audiences.','Sequential story scenes, expressive faces and decorative borders.','The scroll format helps a storyteller reveal a tale one section at a time.','Prepare cloth with a chalk-and-gum ground; draw frames; paint story scenes; add borders and details.','cloth, tamarind seed paste, chalk, pigments, brushes'],
    ['mata-ni-pachedi','Mata ni Pachedi','Gujarat','Ahmedabad region, Gujarat','A painted textile shrine tradition associated with the Vaghri community of Gujarat.','A central goddess surrounded by attendants, animals and narrative panels.','The cloth serves as a portable shrine and honours the Mother Goddess.','Prepare and mordant cloth; block or draw outlines; apply resist and dyes; wash and finish.','cotton cloth, natural dyes, mordants, wooden blocks'],
    ['thangka','Thangka painting','Sikkim and Ladakh (Himalayan Buddhist communities)','Himalayan Buddhist communities','A sacred scroll-painting tradition practiced across Himalayan Buddhist communities; regional styles differ.','Deities, mandalas, lineage figures and carefully ordered borders.','Images support teaching, meditation and devotional practice; subjects follow established traditions.','Prepare and stretch cloth; grid the composition; draw and paint figures; add outlines; mount as a scroll.','cotton cloth, mineral pigments, brushes, silk brocade mount'],
    ['lippan-art','Lippan art','Gujarat','Kutch, Gujarat','A wall-relief tradition from Kutch using clay and mirror pieces on earthen surfaces.','Geometric and organic relief patterns with inset mirrors.','Mirrors catch light in interior spaces; designs vary across makers and local communities.','Prepare the wall or board; shape clay relief; press in mirrors; allow to dry and finish.','clay, camel dung (traditional mixes), mirrors, board'],
    ['sanjhi','Sanjhi paper cutting','Uttar Pradesh','Mathura and Vrindavan, Uttar Pradesh','A stencil-cutting practice associated with devotional settings around Mathura and Vrindavan.','Fine paper stencils depicting foliage, scenes and devotional motifs.','Intricate cut-outs are used to form repeatable patterns and devotional compositions.','Fold or layer paper; draw a design; cut the pattern with fine tools; unfold and display or use as a stencil.','handmade paper, fine scissors or cutting tools, coloured powder'],
    ['bandhani','Bandhani tie-dye','Gujarat and Rajasthan','Western India','A resist-dye textile technique in which tiny sections of cloth are tied before dyeing.','Dots, rings, waves and patterned fields formed by tied points.','The tied areas resist dye and create distinctive patterns; colour and pattern carry regional and occasion-specific meaning.','Mark cloth; tie tiny sections firmly; dye in sequence; untie and finish the fabric.','cotton or silk cloth, thread, textile dyes, water'],
  ];
  for (const [slug,name,stateRegion,region,history,motifs,symbolism,processSteps,materialsUsed] of moreForms) {
    // No clearly reusable Commons image was available for these two traditions;
    // keep the app's illustrated fallback instead of attaching an unrelated photo.
    const hasLicensedImage = !['mata-ni-pachedi', 'sanjhi'].includes(slug);
    const giTagStatus = slug === 'mata-ni-pachedi' ? 'Registered — India GI 694' : 'Unverified — check exact registered name';
    forms.push({ slug, name, stateRegion, history, motifs, symbolism, processSteps, galleryPaths: hasLicensedImage ? `/uploads/seed/${slug}.jpg` : '', states: stateRegion, region, shortDescription: history, materialsUsed, heroImage: hasLicensedImage ? `/uploads/seed/${slug}.jpg` : null, giTagStatus, status: 'PUBLISHED' });
  }
  for (const form of forms) {
    const [stateText, regionText] = form.stateRegion.split(',').map((part) => part.trim());
    const establishedStates = { madhubani: 'Bihar', warli: 'Maharashtra', pattachitra: 'Odisha, West Bengal', bidri: 'Karnataka', thangka: 'Sikkim, Ladakh' };
    const establishedRegions = { madhubani: 'Mithila', warli: 'Palghar district', pattachitra: 'Odisha and West Bengal', bidri: 'Bidar' };
    form.states ||= establishedStates[form.slug] || stateText || form.stateRegion;
    form.region ||= establishedRegions[form.slug] || regionText || stateText || form.stateRegion;
    form.shortDescription ||= form.history;
    form.materialsUsed ||= 'Materials vary by community, region and maker.';
    form.heroImage ||= form.galleryPaths.split(',')[0];
    form.giTagStatus ||= 'Unverified — check exact registered name';
    form.status ||= 'PUBLISHED';
  }
  for (const form of forms) await prisma.artForm.upsert({ where: { slug: form.slug }, update: form, create: form });
  const bySlug = Object.fromEntries((await prisma.artForm.findMany()).map((item) => [item.slug, item]));

  const artisanSeeds = [
    { key: 'sita', email: 'sita@kalasetu.in', name: 'Sita Devi', displayName: 'Sita Devi', village: 'Jitwarpur', region: 'Madhubani, Bihar', artForm: 'madhubani', bio: 'Mithila painter and teacher sharing her family tradition with young artists.', story: 'Sita learned Mithila painting from her mother and now teaches young artists in her village.', status: 'APPROVED', rejectionReason: null },
    { key: 'ramesh', email: 'ramesh@kalasetu.in', name: 'Ramesh Shyam', displayName: 'Ramesh Shyam', village: 'Ganjad', region: 'Palghar, Maharashtra', artForm: 'warli', bio: 'Warli storyteller painting village dances, harvests and everyday life.', story: 'Ramesh carries forward Warli storytelling, painting the dances, harvests and rhythms of village life.', status: 'PENDING', rejectionReason: null },
    { key: 'lakshmi', email: 'lakshmi@kalasetu.in', name: 'Lakshmi Moharana', displayName: 'Lakshmi Moharana', village: 'Raghurajpur', region: 'Puri, Odisha', artForm: 'pattachitra', bio: 'Pattachitra painter specializing in detailed temple stories and floral borders.', story: 'Lakshmi is a Pattachitra painter whose intricate borders and stories reflect her community’s temple art heritage.', status: 'REJECTED', rejectionReason: 'Please add a clear village location and a little more detail about your training.' },
  ];
  const artisans = {};
  for (const a of artisanSeeds) {
    const user = await prisma.user.upsert({ where: { email: a.email }, update: { role: 'ARTISAN' }, create: { name: a.name, email: a.email, passwordHash, role: 'ARTISAN' } });
    const profileData = {
      displayName: a.displayName, village: a.village, region: a.region, bio: a.bio, story: a.story,
      artFormId: bySlug[a.artForm].id, status: a.status,
      submittedAt: new Date('2026-12-03T10:00:00.000Z'), rejectionReason: a.rejectionReason,
    };
    const profile = await prisma.artisanProfile.upsert({ where: { userId: user.id }, update: profileData, create: { userId: user.id, ...profileData } });
    // Keep the seller key (sita/ramesh/lakshmi) separate from their art form.
    artisans[a.key] = profile;
  }

  const productSeeds = [
    ['Lotus Garden', 'A hand-painted celebration of lotus blooms and birds.', 1800, 'madhubani', 'sita'],
    ['Fish of Mithila', 'Paired fish motifs painted in traditional Mithila style.', 2200, 'madhubani', 'sita'],
    ['Peacock Courtyard', 'A bright peacock composition on handmade paper.', 1500, 'madhubani', 'sita'],
    ['Tree of Life', 'A village tree alive with birds and tiny figures.', 2600, 'madhubani', 'sita'],
    ['Tarpa Dance', 'A joyful Warli scene inspired by the tarpa dance.', 1900, 'warli', 'ramesh'],
    ['Village Harvest', 'A rhythmic harvest scene in white on earthy brown.', 2400, 'warli', 'ramesh'],
    ['Forest Friends', 'Animals and trees arranged in classic Warli forms.', 1300, 'warli', 'ramesh'],
    ['Monsoon Village', 'A lively wall-art panel celebrating the rains.', 2100, 'warli', 'ramesh'],
    ['Jagannath Scroll', 'A detailed cloth painting with a traditional border.', 3200, 'pattachitra', 'lakshmi'],
    ['Krishna and the Cowherds', 'A narrative Pattachitra in vivid natural colours.', 3800, 'pattachitra', 'lakshmi'],
    ['Gaja Lakshmi', 'A finely detailed auspicious doorway painting.', 2900, 'pattachitra', 'lakshmi'],
    ['Floral Border Miniature', 'A small framed study of Pattachitra ornament.', 1200, 'pattachitra', 'lakshmi'],
  ];
  for (let i = 0; i < productSeeds.length; i++) {
    const [title, description, price, slug, artisan] = productSeeds[i];
    // Cycle through the three verified art-form images for the sample listings.
    const imagePaths = bySlug[slug].galleryPaths.split(',');
    const imagePath = imagePaths[(i % 4) % imagePaths.length];
    await prisma.product.upsert({ where: { id: i + 1 }, update: { title, description, price, imagePaths: imagePath, artFormId: bySlug[slug].id, artisanId: artisans[artisan].id }, create: { title, description, price, stock: 8, imagePaths: imagePath, artFormId: bySlug[slug].id, artisanId: artisans[artisan].id } });
  }

  const buyer = await prisma.user.upsert({ where: { email: 'learner@kalasetu.in' }, update: {}, create: { name: 'Aarav Mehta', email: 'learner@kalasetu.in', passwordHash, role: 'BUYER' } });
  const courses = [
    { slug: 'madhubani', artisan: 'sita', title: 'Madhubani: Lines, Nature and Story', description: 'Learn the foundations of Mithila painting with artist Sita Devi.', price: 799, coverPath: '/uploads/madhubani-course.jpg', lessons: ['Tools and paper preparation', 'Drawing a lotus composition', 'Colour, pattern and finishing'] },
    { slug: 'warli', artisan: 'ramesh', title: 'Warli Stories in Simple Shapes', description: 'Build a lively Warli village scene with artist Ramesh Shyam.', price: 599, coverPath: '/uploads/warli-course.jpg', lessons: ['The Warli visual language', 'People, animals and movement', 'Compose a tarpa dance'] },
  ];
  for (const c of courses) {
    const course = await prisma.course.upsert({ where: { id: c.slug === 'madhubani' ? 1 : 2 }, update: { title: c.title, description: c.description, price: c.price, artisanId: artisans[c.artisan].id, artFormId: bySlug[c.slug].id, coverPath: c.coverPath, thumbnailUrl: c.coverPath, status: 'PUBLISHED', level: 'Beginner', language: 'English', estimatedMinutes: 75, whatYouWillLearn: 'Prepare materials\nBuild a composition\nFinish a folk painting', requirements: 'No prior experience needed.' }, create: { title: c.title, description: c.description, price: c.price, artisanId: artisans[c.artisan].id, artFormId: bySlug[c.slug].id, coverPath: c.coverPath, thumbnailUrl: c.coverPath, status: 'PUBLISHED', level: 'Beginner', language: 'English', estimatedMinutes: 75, whatYouWillLearn: 'Prepare materials\nBuild a composition\nFinish a folk painting', requirements: 'No prior experience needed.' } });
    for (let i = 0; i < c.lessons.length; i++) await prisma.lesson.upsert({ where: { id: (course.id - 1) * 3 + i + 1 }, update: { title: c.lessons[i], description: 'A practical guided lesson.', videoType: 'YOUTUBE', durationMinutes: 25, isFreePreview: i === 0, position: i + 1, videoUrl: 'https://www.youtube.com/embed/ScMzIvxBSi4' }, create: { courseId: course.id, title: c.lessons[i], description: 'A practical guided lesson.', videoType: 'YOUTUBE', durationMinutes: 25, isFreePreview: i === 0, position: i + 1, videoUrl: 'https://www.youtube.com/embed/ScMzIvxBSi4' } });
  }

  const kitSeeds = [
    ['Mithila Starter Kit', 'Paper, fine brushes and beginner pigments.', 650, 'madhubani', 'sita'],
    ['Natural Colour Set', 'A small set of artist pigments and mixing cups.', 480, 'madhubani', 'sita'],
    ['Warli Painting Kit', 'Earth-tone board, rice-paste powder and brush.', 550, 'warli', 'ramesh'],
    ['Warli Practice Pack', 'Reusable practice sheets and a detail brush.', 350, 'warli', 'ramesh'],
  ];
  for (let i = 0; i < kitSeeds.length; i++) {
    const [title, description, price, slug, artisan] = kitSeeds[i];
    await prisma.kit.upsert({ where: { id: i + 1 }, update: { title, description, materials: description, price, artFormId: bySlug[slug].id, artisanId: artisans[artisan].id }, create: { title, description, materials: description, price, stock: 20, imagePath: `/uploads/${slug}-kit.jpg`, artFormId: bySlug[slug].id, artisanId: artisans[artisan].id } });
  }
  const courseRows = await prisma.course.findMany({ orderBy: { id: 'asc' } });
  const kitRows = await prisma.kit.findMany({ orderBy: { id: 'asc' } });
  for (let i = 0; i < 2; i++) await prisma.courseKit.upsert({ where: { courseId_kitId: { courseId: courseRows[i].id, kitId: kitRows[i === 0 ? 0 : 2].id } }, update: { discount: 0.10 }, create: { courseId: courseRows[i].id, kitId: kitRows[i === 0 ? 0 : 2].id, discount: 0.10 } });
  void buyer;
  console.log('Seed complete. Demo password for all accounts: KalaSetu123!');
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
