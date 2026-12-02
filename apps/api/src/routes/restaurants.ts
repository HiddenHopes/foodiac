import { Router } from 'express';
import { z } from 'zod';
import { prisma, type Prisma } from '../db.js';
import { notFound, parse } from '../lib/http.js';
import { haversine } from '../lib/geo.js';

export const restaurantsRouter = Router();

const listSchema = z.object({
  q: z.string().trim().max(60).optional(),
  cuisine: z.string().trim().max(40).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

const listSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  cuisine: true,
  tags: true,
  emoji: true,
  coverColor: true,
  imageUrl: true,
  rating: true,
  ratingCount: true,
  priceLevel: true,
  deliveryFee: true,
  minOrder: true,
  etaMin: true,
  etaMax: true,
  address: true,
  lat: true,
  lng: true,
  isOpen: true,
} satisfies Prisma.RestaurantSelect;

restaurantsRouter.get('/', async (req, res) => {
  const { q, cuisine, lat, lng } = parse(listSchema, req.query);
  const where: Prisma.RestaurantWhereInput = {
    ...(cuisine ? { cuisine: { equals: cuisine, mode: 'insensitive' } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { cuisine: { contains: q, mode: 'insensitive' } },
            { tags: { has: q.toLowerCase() } },
            { items: { some: { name: { contains: q, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };
  const rows = await prisma.restaurant.findMany({ where, select: listSelect, orderBy: { rating: 'desc' } });
  const withDistance = rows.map((r) => ({
    ...r,
    distanceMeters: lat != null && lng != null ? Math.round(haversine({ lat, lng }, r)) : null,
  }));
  if (lat != null && lng != null) {
    withDistance.sort((a, b) => Number(b.isOpen) - Number(a.isOpen) || a.distanceMeters! - b.distanceMeters!);
  }
  res.json({ restaurants: withDistance });
});

restaurantsRouter.get('/cuisines', async (_req, res) => {
  const rows = await prisma.restaurant.groupBy({ by: ['cuisine'], _count: true, orderBy: { cuisine: 'asc' } });
  res.json({ cuisines: rows.map((r) => ({ name: r.cuisine, count: r._count })) });
});

restaurantsRouter.get('/:idOrSlug', async (req, res) => {
  const key = req.params.idOrSlug;
  const restaurant = await prisma.restaurant.findFirst({
    where: { OR: [{ id: key }, { slug: key }] },
    select: {
      ...listSelect,
      categories: {
        orderBy: { sort: 'asc' },
        select: {
          id: true,
          name: true,
          items: {
            where: { isAvailable: true },
            orderBy: { name: 'asc' },
            select: { id: true, name: true, description: true, price: true, emoji: true, imageUrl: true, isPopular: true },
          },
        },
      },
    },
  });
  if (!restaurant) throw notFound('Restaurant not found');
  res.json({ restaurant });
});
