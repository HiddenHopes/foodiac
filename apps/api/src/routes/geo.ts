import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { parse } from '../lib/http.js';
import { getRoute, reverseGeocode, searchPlaces } from '../services/geo.js';

export const geoRouter = Router();

// Protect the free upstream services from abuse.
geoRouter.use(rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false }));

const lat = z.coerce.number().min(-90).max(90);
const lng = z.coerce.number().min(-180).max(180);

geoRouter.get('/search', async (req, res) => {
  const q = parse(
    z.object({ q: z.string().trim().min(2).max(120), lat: lat.optional(), lng: lng.optional() }),
    req.query,
  );
  const near = q.lat != null && q.lng != null ? { lat: q.lat, lng: q.lng } : undefined;
  res.json({ places: await searchPlaces(q.q, near) });
});

geoRouter.get('/reverse', async (req, res) => {
  const q = parse(z.object({ lat, lng }), req.query);
  res.json({ place: await reverseGeocode(q) });
});

geoRouter.get('/route', async (req, res) => {
  const q = parse(z.object({ fromLat: lat, fromLng: lng, toLat: lat, toLng: lng }), req.query);
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ route: await getRoute({ lat: q.fromLat, lng: q.fromLng }, { lat: q.toLat, lng: q.toLng }) });
});
