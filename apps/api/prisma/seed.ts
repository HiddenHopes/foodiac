/**
 * Demo data: restaurants around Dhaka + one account per role.
 * Re-running wipes and re-creates everything (dev only!).
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

type Item = [name: string, description: string, price: number, emoji: string, popular?: boolean];
type Seed = {
  name: string;
  cuisine: string;
  tags: string[];
  emoji: string;
  coverColor: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  ratingCount: number;
  priceLevel: number;
  deliveryFee: number;
  minOrder: number;
  eta: [number, number];
  owned?: boolean;
  menu: Record<string, Item[]>;
};

const restaurants: Seed[] = [
  {
    name: 'Pelican Pizza Co.',
    cuisine: 'Pizza',
    tags: ['pizza', 'italian', 'cheese'],
    emoji: '🍕',
    coverColor: '#FFB4A2',
    description: 'Stone-baked pizzas with a beak-ful of cheese.',
    address: 'Road 11, Gulshan 1, Dhaka',
    lat: 23.7806,
    lng: 90.4163,
    rating: 4.7,
    ratingCount: 1820,
    priceLevel: 2,
    deliveryFee: 49,
    minOrder: 250,
    eta: [25, 35],
    owned: true,
    menu: {
      'Signature pizzas': [
        ['Margherita', 'San Marzano tomato, mozzarella, basil', 590, '🍕', true],
        ['Pepperoni Plunge', 'Double beef pepperoni, oregano', 790, '🍕', true],
        ['Smoky BBQ Chicken', 'BBQ sauce, grilled chicken, red onion', 820, '🍗'],
        ['Garden Veggie', 'Peppers, olives, mushrooms, corn', 650, '🫑'],
      ],
      Sides: [
        ['Garlic Knots (6)', 'Butter, garlic, parmesan', 220, '🧄'],
        ['Cheesy Wedges', 'Potato wedges with cheese dip', 260, '🍟'],
      ],
      Drinks: [
        ['Lemon Soda', 'Freshly squeezed', 120, '🍋'],
        ['Cola 500ml', 'Ice cold', 90, '🥤'],
      ],
    },
  },
  {
    name: 'Kacchi Kingdom',
    cuisine: 'Biryani',
    tags: ['biryani', 'kacchi', 'bangladeshi', 'rice'],
    emoji: '🍛',
    coverColor: '#FFD38A',
    description: 'Slow-cooked mutton kacchi, the old Dhaka way.',
    address: 'Road 27, Dhanmondi, Dhaka',
    lat: 23.7561,
    lng: 90.374,
    rating: 4.8,
    ratingCount: 3410,
    priceLevel: 2,
    deliveryFee: 39,
    minOrder: 200,
    eta: [30, 45],
    menu: {
      Biryani: [
        ['Mutton Kacchi', 'Basmati, tender mutton, aloo, borhani', 450, '🍛', true],
        ['Chicken Biryani', 'Fragrant rice with chicken roast', 320, '🍗', true],
        ['Beef Tehari', 'Old Dhaka style mustard-oil tehari', 260, '🥘'],
      ],
      Extras: [
        ['Jali Kabab', 'Spiced beef patty', 90, '🧆'],
        ['Firni', 'Rice pudding with cardamom', 80, '🍮'],
        ['Borhani', 'Spiced yogurt drink', 70, '🥛'],
      ],
    },
  },
  {
    name: 'Burger Beak',
    cuisine: 'Burgers',
    tags: ['burger', 'fast food', 'fries'],
    emoji: '🍔',
    coverColor: '#FFC46B',
    description: 'Smash burgers big enough to fill a pelican pouch.',
    address: 'Road 11, Banani, Dhaka',
    lat: 23.7937,
    lng: 90.4066,
    rating: 4.6,
    ratingCount: 2210,
    priceLevel: 2,
    deliveryFee: 45,
    minOrder: 200,
    eta: [20, 30],
    owned: true,
    menu: {
      Burgers: [
        ['Classic Smash', 'Double beef smash, cheese, pickles', 420, '🍔', true],
        ['Crispy Chicken', 'Buttermilk fried chicken, slaw', 380, '🍗', true],
        ['Mushroom Swiss', 'Beef, sautéed mushroom, swiss', 460, '🍄'],
        ['Veggie Pouch', 'Grilled halloumi & veggie patty', 360, '🥬'],
      ],
      Sides: [
        ['Loaded Fries', 'Cheese sauce, jalapeño, beef bits', 280, '🍟'],
        ['Onion Rings', 'Beer-battered', 190, '🧅'],
      ],
      Shakes: [
        ['Oreo Shake', 'Thick & creamy', 260, '🥤'],
        ['Mango Lassi', 'Sweet Rajshahi mango', 180, '🥭'],
      ],
    },
  },
  {
    name: 'Sushi Shore',
    cuisine: 'Japanese',
    tags: ['sushi', 'japanese', 'ramen', 'seafood'],
    emoji: '🍣',
    coverColor: '#A7D8F0',
    description: 'Fresh catch rolls & ramen — a pelican-approved fish market.',
    address: 'Gulshan Avenue, Gulshan 2, Dhaka',
    lat: 23.7949,
    lng: 90.4144,
    rating: 4.5,
    ratingCount: 760,
    priceLevel: 3,
    deliveryFee: 69,
    minOrder: 500,
    eta: [35, 50],
    menu: {
      Rolls: [
        ['Salmon Avocado Roll (8)', 'Norwegian salmon, avocado', 890, '🍣', true],
        ['Dragon Roll (8)', 'Prawn tempura, eel sauce', 960, '🐉'],
        ['Cucumber Maki (6)', 'Light & crunchy', 390, '🥒'],
      ],
      Ramen: [
        ['Tonkotsu Ramen', 'Rich broth, chashu, egg', 750, '🍜', true],
        ['Miso Veg Ramen', 'Tofu, corn, scallion', 620, '🍜'],
      ],
    },
  },
  {
    name: 'Dhaka Street Bites',
    cuisine: 'Street food',
    tags: ['fuchka', 'chotpoti', 'street food', 'snacks'],
    emoji: '🥟',
    coverColor: '#C9F2C7',
    description: 'Fuchka, chotpoti and singara — tangy, spicy, perfect.',
    address: 'Mohakhali DOHS, Dhaka',
    lat: 23.7779,
    lng: 90.405,
    rating: 4.4,
    ratingCount: 1290,
    priceLevel: 1,
    deliveryFee: 29,
    minOrder: 100,
    eta: [20, 30],
    menu: {
      Chaat: [
        ['Fuchka (10 pcs)', 'Tamarind water, egg, chickpea', 120, '🥟', true],
        ['Chotpoti', 'Spiced yellow peas, egg, tamarind', 110, '🥣', true],
        ['Velpuri', 'Crispy puri with potato mash', 100, '🫓'],
      ],
      Fried: [
        ['Singara (4)', 'Potato-filled pastry', 60, '🥐'],
        ['Beguni (6)', 'Batter-fried eggplant', 70, '🍆'],
      ],
    },
  },
  {
    name: 'Green Bowl',
    cuisine: 'Healthy',
    tags: ['salad', 'healthy', 'vegan', 'bowls'],
    emoji: '🥗',
    coverColor: '#B8E6C9',
    description: 'Colourful bowls, cold-pressed juices, zero guilt.',
    address: 'Road 90, Gulshan 2, Dhaka',
    lat: 23.7975,
    lng: 90.4186,
    rating: 4.6,
    ratingCount: 540,
    priceLevel: 2,
    deliveryFee: 49,
    minOrder: 300,
    eta: [20, 30],
    menu: {
      Bowls: [
        ['Grilled Chicken Bowl', 'Quinoa, greens, tahini', 520, '🥗', true],
        ['Vegan Buddha Bowl', 'Chickpeas, roasted veg, hummus', 480, '🥙'],
        ['Poke Bowl', 'Tuna, rice, edamame, mango', 640, '🐟'],
      ],
      Juices: [
        ['Green Detox', 'Spinach, apple, ginger', 220, '🥤'],
        ['ABC Juice', 'Apple, beetroot, carrot', 220, '🧃'],
      ],
    },
  },
  {
    name: 'Sweet Wings Bakery',
    cuisine: 'Desserts',
    tags: ['cake', 'dessert', 'bakery', 'sweet'],
    emoji: '🍰',
    coverColor: '#F7C6E0',
    description: 'Cakes, pastries & cookies baked fresh every morning.',
    address: 'Kemal Ataturk Ave, Banani, Dhaka',
    lat: 23.7925,
    lng: 90.4005,
    rating: 4.7,
    ratingCount: 980,
    priceLevel: 2,
    deliveryFee: 39,
    minOrder: 150,
    eta: [20, 35],
    menu: {
      Cakes: [
        ['Chocolate Fudge Slice', 'Belgian chocolate layers', 260, '🍫', true],
        ['Red Velvet Slice', 'Cream cheese frosting', 280, '🍰'],
        ['NY Cheesecake', 'Classic baked, berry compote', 320, '🍰', true],
      ],
      Cookies: [
        ['Choco Chip Cookie (3)', 'Chewy center, crisp edges', 180, '🍪'],
        ['Cinnamon Roll', 'Glazed, warm', 160, '🥐'],
      ],
    },
  },
  {
    name: 'Wok & Roll',
    cuisine: 'Chinese',
    tags: ['chinese', 'noodles', 'thai', 'wok'],
    emoji: '🍜',
    coverColor: '#FFCDB2',
    description: 'Deshi-Chinese favourites, wok-tossed to order.',
    address: 'Tejgaon Link Road, Dhaka',
    lat: 23.7633,
    lng: 90.3925,
    rating: 4.3,
    ratingCount: 1500,
    priceLevel: 2,
    deliveryFee: 45,
    minOrder: 250,
    eta: [25, 40],
    menu: {
      Mains: [
        ['Chicken Chowmein', 'Wok-tossed noodles, veg', 340, '🍜', true],
        ['Thai Fried Rice', 'Egg, prawn, chicken', 360, '🍚', true],
        ['Chilli Chicken', 'Dry, spicy, capsicum', 390, '🌶️'],
      ],
      Soups: [
        ['Thai Soup (bowl)', 'Hot & sour, seafood', 420, '🍲'],
        ['Corn Soup (bowl)', 'Chicken & sweet corn', 320, '🌽'],
      ],
    },
  },
  {
    name: 'Chai Cove',
    cuisine: 'Cafe',
    tags: ['coffee', 'tea', 'cafe', 'breakfast'],
    emoji: '☕',
    coverColor: '#E3D5CA',
    description: 'Milk tea, cold brew and all-day breakfast by the lake.',
    address: 'Gulshan-Badda Link Road, Dhaka',
    lat: 23.7806,
    lng: 90.4265,
    rating: 4.5,
    ratingCount: 670,
    priceLevel: 1,
    deliveryFee: 35,
    minOrder: 120,
    eta: [15, 25],
    menu: {
      Drinks: [
        ['Masala Chai', 'Spiced milk tea', 80, '🍵', true],
        ['Iced Cold Brew', '18-hour steep', 220, '🧋', true],
        ['Hot Chocolate', 'Rich & creamy', 190, '☕'],
      ],
      Breakfast: [
        ['Paratha & Egg', 'Two parathas, masala omelette', 150, '🍳'],
        ['Club Sandwich', 'Chicken, egg, fries', 290, '🥪'],
      ],
    },
  },
  {
    name: 'Tandoori Tide',
    cuisine: 'Indian',
    tags: ['indian', 'tandoori', 'naan', 'curry'],
    emoji: '🍗',
    coverColor: '#FFB703',
    description: 'Clay-oven kebabs, buttery naan and rich curries.',
    address: 'Satmasjid Road, Dhanmondi, Dhaka',
    lat: 23.7476,
    lng: 90.3713,
    rating: 4.6,
    ratingCount: 1120,
    priceLevel: 2,
    deliveryFee: 49,
    minOrder: 300,
    eta: [30, 45],
    menu: {
      Tandoor: [
        ['Chicken Tikka', 'Smoky boneless chicken', 420, '🍢', true],
        ['Tandoori Chicken (half)', 'Classic red marinade', 480, '🍗'],
        ['Butter Naan', 'Soft & buttery', 60, '🫓', true],
      ],
      Curries: [
        ['Butter Chicken', 'Creamy tomato gravy', 520, '🍛', true],
        ['Dal Makhani', 'Black lentils, slow-cooked', 320, '🥘'],
      ],
    },
  },
];

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

async function main() {
  console.log('Seeding…');
  await prisma.orderEvent.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.menuCategory.deleteMany();
  await prisma.restaurant.deleteMany();
  await prisma.address.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('pelican123', 10);
  const [customer, , partner] = await Promise.all([
    prisma.user.create({
      data: { name: 'Nadia Rahman', email: 'customer@foodiac.app', phone: '+8801700000001', role: 'CUSTOMER', passwordHash },
    }),
    prisma.user.create({
      data: { name: 'Rafi Ahmed', email: 'rider@foodiac.app', phone: '+8801700000002', role: 'RIDER', passwordHash },
    }),
    prisma.user.create({
      data: { name: 'Pelican Kitchens Ltd', email: 'partner@foodiac.app', phone: '+8801700000003', role: 'RESTAURANT', passwordHash },
    }),
    prisma.user.create({ data: { name: 'Admin', email: 'admin@foodiac.app', role: 'ADMIN', passwordHash } }),
    prisma.user.create({
      data: {
        name: 'Pelly (bot rider)',
        email: 'pelly.bot@foodiac.app',
        role: 'RIDER',
        isBot: true,
        passwordHash: await bcrypt.hash(crypto.randomUUID(), 10),
      },
    }),
  ]);

  await prisma.address.create({
    data: { userId: customer.id, label: 'Home', line: 'House 12, Road 7, Banani, Dhaka', lat: 23.7904, lng: 90.4045 },
  });

  for (const r of restaurants) {
    const restaurant = await prisma.restaurant.create({
      data: {
        slug: slugify(r.name),
        name: r.name,
        cuisine: r.cuisine,
        tags: r.tags,
        emoji: r.emoji,
        coverColor: r.coverColor,
        description: r.description,
        address: r.address,
        lat: r.lat,
        lng: r.lng,
        rating: r.rating,
        ratingCount: r.ratingCount,
        priceLevel: r.priceLevel,
        deliveryFee: r.deliveryFee,
        minOrder: r.minOrder,
        etaMin: r.eta[0],
        etaMax: r.eta[1],
        ownerId: r.owned ? partner.id : null,
      },
    });
    let sort = 0;
    for (const [category, items] of Object.entries(r.menu)) {
      const cat = await prisma.menuCategory.create({ data: { restaurantId: restaurant.id, name: category, sort: sort++ } });
      await prisma.menuItem.createMany({
        data: items.map(([name, description, price, emoji, popular]) => ({
          restaurantId: restaurant.id,
          categoryId: cat.id,
          name,
          description,
          price,
          emoji,
          isPopular: !!popular,
        })),
      });
    }
  }
  console.log(`✅ Seeded ${restaurants.length} restaurants. Demo password for all accounts: pelican123`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
