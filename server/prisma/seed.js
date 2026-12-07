require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { PrismaClient } = require('@prisma/client');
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
    const course = await prisma.course.upsert({ where: { id: c.slug === 'madhubani' ? 1 : 2 }, update: { title: c.title, description: c.description, price: c.price, artisanId: artisans[c.artisan].id, artFormId: bySlug[c.slug].id, coverPath: c.coverPath }, create: { title: c.title, description: c.description, price: c.price, artisanId: artisans[c.artisan].id, artFormId: bySlug[c.slug].id, coverPath: c.coverPath } });
    for (let i = 0; i < c.lessons.length; i++) await prisma.lesson.upsert({ where: { id: (course.id - 1) * 3 + i + 1 }, update: { title: c.lessons[i], position: i + 1, videoUrl: 'https://www.youtube.com/embed/ScMzIvxBSi4' }, create: { courseId: course.id, title: c.lessons[i], position: i + 1, videoUrl: 'https://www.youtube.com/embed/ScMzIvxBSi4' } });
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
