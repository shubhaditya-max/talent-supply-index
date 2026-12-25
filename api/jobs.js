// Canonical city names verified against SerpApi's locations.json (target_type: City).
// Notably, "Delhi NCR, India" returns no match in SerpApi and triggers a 400 error,
// while "Bangalore, India" only fuzzy-matches suburbs instead of Bengaluru.
const CITY_LOCATIONS = {
  Bangalore: 'Bengaluru,Karnataka,India',
  Mumbai: 'Mumbai,Maharashtra,India',
  'Delhi NCR': 'Delhi,Delhi,India',
  Hyderabad: 'Hyderabad,Telangana,India',
  Pune: 'Pune,Maharashtra,India',
  Chennai: 'Chennai,Tamil Nadu,India',
  Kolkata: 'Kolkata,West Bengal,India',
};

const ROLES = [
  'Machine Learning Engineer', 'Backend Engineer (Node.js)', 'Product Manager',
  'Data Scientist', 'DevOps / SRE', 'Frontend Engineer (React)', 'iOS Developer',
  'Sales Manager (B2B SaaS)', 'UI/UX Designer',
];

// Only the exact requests the website makes are allowed, so arbitrary text or
// extra parameters cannot spend SerpApi quota.
function isAllowedQuery(req) {
  const params = new URL(req.url, 'http://localhost').searchParams;
  const keys = [...params.keys()];
  return keys.length === new Set(keys).size
    && keys.every((k) => ['role', 'city', 'limit'].includes(k))
    && ROLES.includes(params.get('role'))
    && Object.hasOwn(CITY_LOCATIONS, params.get('city'))
    && params.get('limit') === '5';
}

function readQueryParam(req, name) {
  if (req.query && typeof req.query[name] === 'string') {
    return req.query[name].trim();
  }
  if (typeof req.url === 'string') {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const value = parsed.searchParams.get(name);
      return typeof value === 'string' ? value.trim() : '';
    } catch {
      return '';
    }
  }
  return '';
}

function resolveSerpLocation(city) {
  if (Object.hasOwn(CITY_LOCATIONS, city)) {
    return CITY_LOCATIONS[city];
  }
  return `${city}, India`;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey) {
    console.error('api/jobs: SERPAPI_API_KEY is not configured.');
    return res.status(503).json({
      error: 'Live job listings are temporarily unavailable right now.',
    });
  }

  if (!isAllowedQuery(req)) {
    return res.status(400).json({
      error: 'Please select a supported role and city to view job listings.',
    });
  }

  const role = readQueryParam(req, 'role');
  const city = readQueryParam(req, 'city');
  const limit = 5;

  const location = resolveSerpLocation(city);

  try {
    const params = new URLSearchParams({
      engine: 'google_jobs',
      q: role,
      location,
      gl: 'in',
      hl: 'en',
      api_key: apiKey,
    });

    const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`);
    if (!response.ok) {
      let upstreamDetail = `${response.status} ${response.statusText}`;
      try {
        const errBody = await response.json();
        if (errBody?.error) upstreamDetail = `${response.status}: ${errBody.error}`;
      } catch {
        // Ignore non-JSON error body
      }
      console.error(`api/jobs: SerpApi failed for role="${role}" city="${city}" location="${location}" (${upstreamDetail})`);
      return res.status(502).json({
        error: `We couldn't load live job listings for ${role} in ${city} right now. Please try another city or check back shortly.`,
      });
    }

    const data = await response.json();
    if (data.error) {
      console.error(`api/jobs: SerpApi error for role="${role}" city="${city}" location="${location}": ${data.error}`);
      return res.status(502).json({
        error: `We couldn't load live job listings for ${role} in ${city} right now. Please try another city or check back shortly.`,
      });
    }

    const rawJobs = Array.isArray(data.jobs_results) ? data.jobs_results.slice(0, limit) : [];
    const jobs = rawJobs.map((job) => ({
      title: job.title ?? 'Untitled role',
      company: job.company_name ?? 'Unknown company',
      location: job.location ?? `${city}, India`,
      via: job.via ?? null,
      posted_at: job.detected_extensions?.posted_at ?? null,
      schedule_type: job.detected_extensions?.schedule_type ?? null,
      salary: job.detected_extensions?.salary ?? null,
      apply_link: job.apply_options?.[0]?.link ?? job.share_link ?? null,
    }));

    // Cache on Vercel's CDN for 7 days to protect SerpApi quota
    res.setHeader('Cache-Control', 's-maxage=604800, stale-while-revalidate=86400');

    return res.status(200).json({
      role,
      city,
      location,
      source: 'Google Jobs via SerpApi',
      fetched_at: new Date().toISOString(),
      count: jobs.length,
      jobs,
    });
  } catch (err) {
    console.error('api/jobs: unexpected error:', err instanceof Error ? err.message : err);
    return res.status(500).json({
      error: 'Live job listings could not be loaded right now. Please try again in a moment.',
    });
  }
};

module.exports.CITY_LOCATIONS = CITY_LOCATIONS;
module.exports.resolveSerpLocation = resolveSerpLocation;
