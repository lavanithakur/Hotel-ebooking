import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
  dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
}
import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import {
  calculateBookingPricing,
  generateBookingReference,
  getTodayUtc
} from '../utils/bookingUtils.js';

function addDays(baseDate, days) {
  return new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
}

const HOTELS_SEED = [
  // --- DELHI NCR (Affordable to Posh across South/Central Delhi, Gurugram, Noida, Dwarka) ---
  {
    name: 'Lodhi Sandstone Suites',
    city: 'New Delhi',
    state: 'Delhi',
    areaTier: 'Posh',
    address: '32 Jor Bagh Road, Near Lodhi Gardens, New Delhi 110003',
    coordinates: { lat: 28.5906, lng: 77.2197 },
    description:
      'Set beside tree-lined avenues near Lodhi Gardens, featuring sandstone colonnades, an indoor heated pool, and private library lounges.',
    basePricePerNight: 14200,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Pool', 'Gym', 'Restaurant', 'Workspace'],
    imageUrl:
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80'
    ],
    offer: { active: false, title: '', discountPercent: 0, description: '' },
    roomTypes: [
      {
        name: 'Park View Queen',
        description: 'Overlooks mature neem trees with quiet acoustic glazing and marble bath.',
        bedType: '1 Queen Bed',
        sizeSqm: 31,
        maxGuests: 2,
        pricePerNight: 14200,
        totalRooms: 4,
        imageUrl:
          'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80'
      },
      {
        name: 'Diplomat Veranda Suite',
        description: 'Generous suite with private veranda and separate dining space.',
        bedType: '1 King Bed',
        sizeSqm: 58,
        maxGuests: 3,
        pricePerNight: 21500,
        totalRooms: 2,
        imageUrl:
          'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Karol Bagh Courtyard Inn',
    city: 'New Delhi',
    state: 'Delhi',
    areaTier: 'Affordable',
    address: '18 Pusa Road, Karol Bagh, New Delhi 110005',
    coordinates: { lat: 28.6448, lng: 77.1888 },
    description:
      'Clean, practical city hotel steps from Karol Bagh metro station with quiet acoustic rooms, reliable fiber Wi-Fi, and 24-hour desk support.',
    basePricePerNight: 3200,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Workspace'],
    imageUrl:
      'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80'
    ],
    offer: {
      active: true,
      title: 'City Commuter Rate',
      discountPercent: 10,
      description: '10% off weekday bookings with complimentary morning tea and breakfast.'
    },
    roomTypes: [
      {
        name: 'Compact Metro Double',
        description: 'Bright functional double room with study table and rain shower.',
        bedType: '1 Queen Bed',
        sizeSqm: 22,
        maxGuests: 2,
        pricePerNight: 3200,
        totalRooms: 6,
        imageUrl:
          'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Hauz Khas Terrace Stay',
    city: 'New Delhi',
    state: 'Delhi',
    areaTier: 'Mid-Range',
    address: 'B-24 Green Park Extension, New Delhi 110016',
    coordinates: { lat: 28.5562, lng: 77.2066 },
    description:
      'Neighborhood stone-and-brick townhouse near Deer Park with sunlit reading balconies, kitchen dining, and calm residential surroundings.',
    basePricePerNight: 6800,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Workspace', 'Restaurant'],
    imageUrl:
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80'
    ],
    offer: { active: false, title: '', discountPercent: 0, description: '' },
    roomTypes: [
      {
        name: 'Parkside Balcony King',
        description: 'Timber-floored king room opening onto a shaded residential balcony.',
        bedType: '1 King Bed',
        sizeSqm: 29,
        maxGuests: 2,
        pricePerNight: 6800,
        totalRooms: 4,
        imageUrl:
          'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Golf Course Boulevard Hotel',
    city: 'Gurugram',
    state: 'Haryana',
    areaTier: 'Posh',
    address: 'Plot 9, Golf Course Road, DLF Phase 5, Gurugram 122009',
    coordinates: { lat: 28.4595, lng: 77.0866 },
    description:
      'Contemporary limestone hotel along Golf Course Road featuring private meeting suites, temperature-controlled lap pool, and fitness club.',
    basePricePerNight: 15400,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Pool', 'Gym', 'Restaurant', 'Workspace'],
    imageUrl:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80'
    ],
    offer: {
      active: true,
      title: 'Executive Weekend',
      discountPercent: 15,
      description: '15% off suites with late checkout and complimentary breakfast.'
    },
    roomTypes: [
      {
        name: 'Boulevard King Suite',
        description: 'Soundproofed suite overlooking landscaped greens with ergonomic study.',
        bedType: '1 King Bed',
        sizeSqm: 44,
        maxGuests: 3,
        pricePerNight: 15400,
        totalRooms: 4,
        imageUrl:
          'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Sector 29 Brick House',
    city: 'Gurugram',
    state: 'Haryana',
    areaTier: 'Affordable',
    address: 'SCO 42, Sector 29, Near HUDA City Centre, Gurugram 122001',
    coordinates: { lat: 28.4675, lng: 77.0642 },
    description:
      'Affordable urban stay walking distance from Sector 29 dining and Metro connectivity, tailored for short business trips.',
    basePricePerNight: 3400,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Workspace'],
    imageUrl:
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    offer: { active: false, title: '', discountPercent: 0, description: '' },
    roomTypes: [
      {
        name: 'Metro Studio Queen',
        description: 'Clean studio with work desk, kettle, and fast Wi-Fi.',
        bedType: '1 Queen Bed',
        sizeSqm: 23,
        maxGuests: 2,
        pricePerNight: 3400,
        totalRooms: 5,
        imageUrl:
          'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Sector 62 Meridian Residency',
    city: 'Noida',
    state: 'Uttar Pradesh',
    areaTier: 'Mid-Range',
    address: 'Plot B-14, Institutional Area, Sector 62, Noida 201309',
    coordinates: { lat: 28.6279, lng: 77.3649 },
    description:
      'Quiet corporate-friendly hotel near Sector 62 campuses with fitness room, shaded courtyard dining, and covered parking.',
    basePricePerNight: 6200,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Gym', 'Workspace', 'Restaurant'],
    imageUrl:
      'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    offer: {
      active: true,
      title: 'Tech Park Stay',
      discountPercent: 10,
      description: '10% reduction on stays of 2 nights or longer.'
    },
    roomTypes: [
      {
        name: 'Residency Deluxe King',
        description: 'Spacious work-ready room with natural daylight.',
        bedType: '1 King Bed',
        sizeSqm: 28,
        maxGuests: 2,
        pricePerNight: 6200,
        totalRooms: 5,
        imageUrl:
          'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Sector 18 Cedar Rooms',
    city: 'Noida',
    state: 'Uttar Pradesh',
    areaTier: 'Affordable',
    address: 'J-12, Sector 18 Market Lane, Noida 201301',
    coordinates: { lat: 28.5708, lng: 77.3261 },
    description:
      'Well-kept budget boutique stay minutes from Sector 18 Metro with clean linen, quiet upper-floor rooms, and breakfast.',
    basePricePerNight: 2950,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Workspace'],
    imageUrl:
      'https://images.unsplash.com/photo-1590490359683-658d3d23f972?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    offer: { active: false, title: '', discountPercent: 0, description: '' },
    roomTypes: [
      {
        name: 'Standard Double',
        description: 'Simple, clean double room for solo travelers and couples.',
        bedType: '1 Double Bed',
        sizeSqm: 20,
        maxGuests: 2,
        pricePerNight: 2950,
        totalRooms: 6,
        imageUrl:
          'https://images.unsplash.com/photo-1590490359683-658d3d23f972?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },

  // --- MUMBAI (Affordable to Posh within 10-18 km) ---
  {
    name: 'Colaba Sandstone House',
    city: 'Mumbai',
    state: 'Maharashtra',
    areaTier: 'Posh',
    address: '14 Arthur Bunder Road, Colaba, Mumbai 400005',
    coordinates: { lat: 18.9151, lng: 72.8286 },
    description:
      'A restored heritage basalt and teakwood hotel near the Arabian Sea promenade with high-ceilinged rooms and coastal dining.',
    basePricePerNight: 16200,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Restaurant', 'Workspace', 'Gym'],
    imageUrl:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80'
    ],
    offer: {
      active: true,
      title: 'Harbor Season Rate',
      discountPercent: 15,
      description: '15% off nightly room rates including morning breakfast.'
    },
    roomTypes: [
      {
        name: 'Colaba Heritage King',
        description: 'Teak louvered windows, stone bath, and dedicated writing desk.',
        bedType: '1 King Bed',
        sizeSqm: 32,
        maxGuests: 2,
        pricePerNight: 16200,
        totalRooms: 4,
        imageUrl:
          'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Bandra Pali Terrace',
    city: 'Mumbai',
    state: 'Maharashtra',
    areaTier: 'Mid-Range',
    address: '21 Pali Hill Road, Bandra West, Mumbai 400050',
    coordinates: { lat: 19.0607, lng: 72.8273 },
    description:
      'Leafy Bandra hillside hotel offering quiet courtyard rooms, espresso bar, and easy access to BKC.',
    basePricePerNight: 8800,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Workspace', 'Restaurant'],
    imageUrl:
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    offer: { active: false, title: '', discountPercent: 0, description: '' },
    roomTypes: [
      {
        name: 'Pali Garden Queen',
        description: 'Quiet tree-shaded room with balcony seat.',
        bedType: '1 Queen Bed',
        sizeSqm: 26,
        maxGuests: 2,
        pricePerNight: 8800,
        totalRooms: 4,
        imageUrl:
          'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Andheri Transit Suites',
    city: 'Mumbai',
    state: 'Maharashtra',
    areaTier: 'Affordable',
    address: '72 Marol Maroshi Road, Andheri East, Mumbai 400059',
    coordinates: { lat: 19.1136, lng: 72.8826 },
    description:
      'Clean, affordable stay near Mumbai International Airport and Metro Line 1 with soundproofed windows and breakfast.',
    basePricePerNight: 3900,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Workspace'],
    imageUrl:
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    offer: { active: false, title: '', discountPercent: 0, description: '' },
    roomTypes: [
      {
        name: 'Transit Standard Room',
        description: 'Sound-insulated double room ideal for flyers and short city visits.',
        bedType: '1 Queen Bed',
        sizeSqm: 22,
        maxGuests: 2,
        pricePerNight: 3900,
        totalRooms: 6,
        imageUrl:
          'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },

  // --- BENGALURU (Affordable to Posh within 6 km) ---
  {
    name: 'Lavelle Stone Residence',
    city: 'Bengaluru',
    state: 'Karnataka',
    areaTier: 'Posh',
    address: '19 Lavelle Road, Shanthala Nagar, Bengaluru 560001',
    coordinates: { lat: 12.9718, lng: 77.5988 },
    description:
      'Granite-clad luxury suites bordering Cubbon Park with rooftop lap pool, gym, and curated dining.',
    basePricePerNight: 15800,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Pool', 'Gym', 'Restaurant', 'Workspace'],
    imageUrl:
      'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    offer: { active: false, title: '', discountPercent: 0, description: '' },
    roomTypes: [
      {
        name: 'Cubbon Park King Suite',
        description: 'Corner suite with raintree canopy views and private study.',
        bedType: '1 King Bed',
        sizeSqm: 46,
        maxGuests: 3,
        pricePerNight: 15800,
        totalRooms: 3,
        imageUrl:
          'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Indiranagar Timber Court',
    city: 'Bengaluru',
    state: 'Karnataka',
    areaTier: 'Mid-Range',
    address: '100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru 560038',
    coordinates: { lat: 12.9716, lng: 77.6412 },
    description:
      'A serene brick-and-timber courtyard property in Indiranagar designed for quiet rest and ergonomic coworking.',
    basePricePerNight: 8900,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Workspace', 'Gym', 'Restaurant'],
    imageUrl:
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    offer: {
      active: true,
      title: 'Workweek Courtyard Stay',
      discountPercent: 10,
      description: '10% reduction on studio and suite stays with high-speed fiber Wi-Fi.'
    },
    roomTypes: [
      {
        name: 'Garden Studio King',
        description: 'Quiet courtyard room with ergonomic desk and natural daylight.',
        bedType: '1 King Bed',
        sizeSqm: 30,
        maxGuests: 2,
        pricePerNight: 8900,
        totalRooms: 5,
        imageUrl:
          'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Koramangala Pine Rooms',
    city: 'Bengaluru',
    state: 'Karnataka',
    areaTier: 'Affordable',
    address: '80 Feet Road, 4th Block, Koramangala, Bengaluru 560034',
    coordinates: { lat: 12.9352, lng: 77.6245 },
    description:
      'Budget-friendly boutique hotel in Koramangala 4th Block close to cafes, parks, and tech offices.',
    basePricePerNight: 3600,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Workspace'],
    imageUrl:
      'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    offer: { active: false, title: '', discountPercent: 0, description: '' },
    roomTypes: [
      {
        name: 'Koramangala Queen',
        description: 'Clean timber-trimmed room with work desk and high-speed Wi-Fi.',
        bedType: '1 Queen Bed',
        sizeSqm: 22,
        maxGuests: 2,
        pricePerNight: 3600,
        totalRooms: 5,
        imageUrl:
          'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },

  // --- JAIPUR, GOA, HYDERABAD ---
  {
    name: 'Johari Courtyard Haveli',
    city: 'Jaipur',
    state: 'Rajasthan',
    areaTier: 'Mid-Range',
    address: '88 Prithviraj Road, C-Scheme, Jaipur 302001',
    coordinates: { lat: 26.9065, lng: 75.8065 },
    description:
      'A lime-plaster and red sandstone haveli hotel arranged around a shaded plunge pool and rooftop dining terrace.',
    basePricePerNight: 9400,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Pool', 'Restaurant'],
    imageUrl:
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1595576508898-0ad5c879a061?auto=format&fit=crop&w=1200&q=80'
    ],
    offer: {
      active: true,
      title: 'Desert Winter Escape',
      discountPercent: 20,
      description: '20% off courtyard rooms and suites with complimentary breakfast.'
    },
    roomTypes: [
      {
        name: 'Sandstone Veranda Room',
        description: 'Hand-troweled lime walls, jharokha window seat, and courtyard access.',
        bedType: '1 Queen Bed',
        sizeSqm: 28,
        maxGuests: 2,
        pricePerNight: 9400,
        totalRooms: 4,
        imageUrl:
          'https://images.unsplash.com/photo-1595576508898-0ad5c879a061?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Assagao Laterite Villa',
    city: 'Goa',
    state: 'Goa',
    areaTier: 'Posh',
    address: 'House 204, Badem Sunset Road, Assagao, Goa 403507',
    coordinates: { lat: 15.5937, lng: 73.7764 },
    description:
      'A quiet laterite-stone boutique retreat set among coconut palms, featuring a 20-meter lap pool and shaded garden suites.',
    basePricePerNight: 13500,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Pool', 'Restaurant', 'Workspace'],
    imageUrl:
      'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    offer: {
      active: true,
      title: 'Coastal Retreat Offer',
      discountPercent: 12,
      description: '12% seasonal discount on pool-facing suites.'
    },
    roomTypes: [
      {
        name: 'Palm Garden Suite',
        description: 'Private veranda overlooking the spice garden with solid teak furnishings.',
        bedType: '1 King Bed',
        sizeSqm: 38,
        maxGuests: 3,
        pricePerNight: 13500,
        totalRooms: 4,
        imageUrl:
          'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  },
  {
    name: 'Jubilee Hills Pavilion',
    city: 'Hyderabad',
    state: 'Telangana',
    areaTier: 'Mid-Range',
    address: 'Plot 45, Road No. 36, Jubilee Hills, Hyderabad 500033',
    coordinates: { lat: 17.4326, lng: 78.4071 },
    description:
      'Modern granite and timber property positioned along quiet hills with business workspace, fitness studio, and terrace restaurant.',
    basePricePerNight: 8400,
    taxRate: 0.12,
    facilities: ['Wi-Fi', 'Breakfast', 'Parking', 'Gym', 'Restaurant', 'Workspace'],
    imageUrl:
      'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    offer: { active: false, title: '', discountPercent: 0, description: '' },
    roomTypes: [
      {
        name: 'Pavilion Queen Room',
        description: 'Acoustic-insulated guest room with study desk and walk-in rain shower.',
        bedType: '1 Queen Bed',
        sizeSqm: 27,
        maxGuests: 2,
        pricePerNight: 8400,
        totalRooms: 4,
        imageUrl:
          'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80'
      }
    ]
  }
];

async function runSeed() {
  await connectDB();

  await Review.deleteAll();
  await Booking.deleteAll();
  await Hotel.deleteAll();
  await User.deleteAll();

  const [adminUser, guestClaire, guestDavid, guestAarav] = await User.insertMany([
    {
      name: 'Hannah Lindqvist',
      email: 'admin@stayease.com',
      password: 'Admin123!',
      role: 'admin'
    },
    {
      name: 'Claire Bennett',
      email: 'claire.bennett@example.com',
      password: 'Guest123!',
      role: 'customer'
    },
    {
      name: 'David Sato',
      email: 'david.sato@example.com',
      password: 'Guest123!',
      role: 'customer'
    },
    {
      name: 'Aarav Kulkarni',
      email: 'aarav.kulkarni@example.com',
      password: 'Guest123!',
      role: 'customer'
    }
  ]);

  const hotels = await Hotel.insertMany(HOTELS_SEED);
  const today = getTodayUtc();

  const byName = new Map(hotels.map((h) => [h.name, h]));

  const lodhi = byName.get('Lodhi Sandstone Suites');
  const karolBagh = byName.get('Karol Bagh Courtyard Inn');
  const hauzKhas = byName.get('Hauz Khas Terrace Stay');
  const golfCourse = byName.get('Golf Course Boulevard Hotel');
  const sector29 = byName.get('Sector 29 Brick House');
  const sector62 = byName.get('Sector 62 Meridian Residency');
  const sector18 = byName.get('Sector 18 Cedar Rooms');
  const colaba = byName.get('Colaba Sandstone House');
  const bandra = byName.get('Bandra Pali Terrace');
  const andheri = byName.get('Andheri Transit Suites');
  const lavelle = byName.get('Lavelle Stone Residence');
  const indiranagar = byName.get('Indiranagar Timber Court');
  const koramangala = byName.get('Koramangala Pine Rooms');
  const jaipur = byName.get('Johari Courtyard Haveli');
  const goa = byName.get('Assagao Laterite Villa');
  const hyderabad = byName.get('Jubilee Hills Pavilion');

  const bookingsToInsert = [
    {
      bookingReference: generateBookingReference(),
      user: guestClaire._id,
      hotel: colaba._id,
      roomTypeId: colaba.roomTypes[0]._id,
      roomTypeName: colaba.roomTypes[0].name,
      checkIn: addDays(today, -15),
      checkOut: addDays(today, -12),
      nights: 3,
      guests: 2,
      specialRequests: 'Quiet corner room.',
      pricing: calculateBookingPricing(colaba.roomTypes[0], colaba, 3),
      status: 'completed'
    },
    {
      bookingReference: generateBookingReference(),
      user: guestClaire._id,
      hotel: golfCourse._id,
      roomTypeId: golfCourse.roomTypes[0]._id,
      roomTypeName: golfCourse.roomTypes[0].name,
      checkIn: addDays(today, 9),
      checkOut: addDays(today, 12),
      nights: 3,
      guests: 2,
      specialRequests: 'Late check-in.',
      pricing: calculateBookingPricing(golfCourse.roomTypes[0], golfCourse, 3),
      status: 'confirmed'
    },
    {
      bookingReference: generateBookingReference(),
      user: guestAarav._id,
      hotel: lodhi._id,
      roomTypeId: lodhi.roomTypes[0]._id,
      roomTypeName: lodhi.roomTypes[0].name,
      checkIn: addDays(today, -20),
      checkOut: addDays(today, -18),
      nights: 2,
      guests: 2,
      specialRequests: '',
      pricing: calculateBookingPricing(lodhi.roomTypes[0], lodhi, 2),
      status: 'completed'
    },
    {
      bookingReference: generateBookingReference(),
      user: guestDavid._id,
      hotel: indiranagar._id,
      roomTypeId: indiranagar.roomTypes[0]._id,
      roomTypeName: indiranagar.roomTypes[0].name,
      checkIn: addDays(today, -25),
      checkOut: addDays(today, -22),
      nights: 3,
      guests: 1,
      specialRequests: '',
      pricing: calculateBookingPricing(indiranagar.roomTypes[0], indiranagar, 3),
      status: 'completed'
    },
    {
      bookingReference: generateBookingReference(),
      user: guestAarav._id,
      hotel: jaipur._id,
      roomTypeId: jaipur.roomTypes[0]._id,
      roomTypeName: jaipur.roomTypes[0].name,
      checkIn: addDays(today, -22),
      checkOut: addDays(today, -19),
      nights: 3,
      guests: 2,
      specialRequests: '',
      pricing: calculateBookingPricing(jaipur.roomTypes[0], jaipur, 3),
      status: 'completed'
    },
    {
      bookingReference: generateBookingReference(),
      user: guestAarav._id,
      hotel: goa._id,
      roomTypeId: goa.roomTypes[0]._id,
      roomTypeName: goa.roomTypes[0].name,
      checkIn: addDays(today, -30),
      checkOut: addDays(today, -27),
      nights: 3,
      guests: 2,
      specialRequests: '',
      pricing: calculateBookingPricing(goa.roomTypes[0], goa, 3),
      status: 'completed'
    },
    {
      bookingReference: generateBookingReference(),
      user: guestDavid._id,
      hotel: hyderabad._id,
      roomTypeId: hyderabad.roomTypes[0]._id,
      roomTypeName: hyderabad.roomTypes[0].name,
      checkIn: addDays(today, 6),
      checkOut: addDays(today, 9),
      nights: 3,
      guests: 2,
      specialRequests: '',
      pricing: calculateBookingPricing(hyderabad.roomTypes[0], hyderabad, 3),
      status: 'confirmed'
    }
  ];

  const createdBookings = await Booking.insertMany(bookingsToInsert);

  const reviewsToInsert = [
    {
      hotel: lodhi._id,
      user: guestAarav._id,
      booking: createdBookings[2]._id,
      verifiedStay: true,
      rating: 5,
      title: 'Quiet avenues right beside Lodhi Gardens',
      comment: 'Acoustic windows kept the room completely silent and the heated pool was clean.'
    },
    {
      hotel: karolBagh._id,
      user: guestDavid._id,
      verifiedStay: false,
      rating: 4,
      title: 'Clean budget stay next to metro',
      comment: 'Honest pricing, punctual breakfast, and very convenient for central Delhi transit.'
    },
    {
      hotel: hauzKhas._id,
      user: guestClaire._id,
      verifiedStay: false,
      rating: 5,
      title: 'Peaceful residential balcony near Deer Park',
      comment: 'Great balance of calm neighborhood surroundings and crisp workspace setup.'
    },
    {
      hotel: golfCourse._id,
      user: guestAarav._id,
      verifiedStay: false,
      rating: 5,
      title: 'Spacious executive suites on Golf Course Road',
      comment: 'Soundproofed rooms, fast check-in, and well-maintained pool and gym.'
    },
    {
      hotel: sector29._id,
      user: guestDavid._id,
      verifiedStay: false,
      rating: 4,
      title: 'Practical affordable stay in Sector 29',
      comment: 'Clean studio room, reliable Wi-Fi, and easy walk to the metro.'
    },
    {
      hotel: sector62._id,
      user: guestAarav._id,
      verifiedStay: false,
      rating: 4,
      title: 'Quiet work stay in Noida Sector 62',
      comment: 'Good covered parking and comfortable desk setup.'
    },
    {
      hotel: sector18._id,
      user: guestClaire._id,
      verifiedStay: false,
      rating: 4,
      title: 'Clean and straightforward budget rooms',
      comment: 'Upper-floor room was quiet and well maintained.'
    },
    {
      hotel: colaba._id,
      user: guestDavid._id,
      verifiedStay: false,
      rating: 5,
      title: 'Calm heritage architecture steps from the sea',
      comment: 'Teak shutters block out street traffic and breakfast service was prompt.'
    },
    {
      hotel: bandra._id,
      user: guestAarav._id,
      verifiedStay: false,
      rating: 5,
      title: 'Shaded hillside retreat in Bandra West',
      comment: 'Quiet courtyard rooms and easy cab access to BKC.'
    },
    {
      hotel: andheri._id,
      user: guestClaire._id,
      verifiedStay: false,
      rating: 4,
      title: 'Clean transit stay near airport',
      comment: 'Very convenient for early morning flights with sound-insulated windows.'
    },
    {
      hotel: lavelle._id,
      user: guestAarav._id,
      verifiedStay: false,
      rating: 5,
      title: 'Peaceful canopy views next to Cubbon Park',
      comment: 'Spacious granite suites and quiet rooftop lap pool.'
    },
    {
      hotel: indiranagar._id,
      user: guestDavid._id,
      booking: createdBookings[3]._id,
      verifiedStay: true,
      rating: 5,
      title: 'Fast workspace Wi-Fi and peaceful courtyard',
      comment: 'Great spot in Indiranagar for a work trip with dependable desk setup.'
    },
    {
      hotel: koramangala._id,
      user: guestClaire._id,
      verifiedStay: false,
      rating: 4,
      title: 'Well-kept affordable room in Koramangala',
      comment: 'Clean linen, good natural light, and quick check-in.'
    },
    {
      hotel: jaipur._id,
      user: guestAarav._id,
      booking: createdBookings[4]._id,
      verifiedStay: true,
      rating: 4,
      title: 'Cool sandstone interiors and shaded plunge pool',
      comment: 'Traditional courtyard layout keeps the rooms naturally cool.'
    },
    {
      hotel: goa._id,
      user: guestAarav._id,
      booking: createdBookings[5]._id,
      verifiedStay: true,
      rating: 5,
      title: 'Restful palm garden and 20m lap pool',
      comment: 'Well away from crowded beaches yet close to great cafes in Assagao.'
    },
    {
      hotel: hyderabad._id,
      user: guestClaire._id,
      verifiedStay: false,
      rating: 4,
      title: 'Practical business stay in Jubilee Hills',
      comment: 'Easy parking, spacious desk, and well-maintained gym.'
    }
  ];

  await Review.insertMany(reviewsToInsert);

  const reviewStats = await Review.getStatsForAllHotels();

  for (const stat of reviewStats) {
    await Hotel.updateRating(stat.hotel_id, {
      ratingAverage: Math.round(stat.avg_rating * 10) / 10,
      reviewCount: stat.count
    });
  }

  console.log('Seed completed:');
  console.log(`- Users: 4 (Admin: ${adminUser.email})`);
  console.log(`- Hotels: ${hotels.length}`);
  console.log(`- Bookings: ${createdBookings.length}`);
  console.log(`- Reviews: ${reviewsToInsert.length}`);
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
