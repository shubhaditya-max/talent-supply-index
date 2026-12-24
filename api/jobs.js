module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'SERPAPI_API_KEY is not configured in Vercel Environment Variables.',
    });
  }

  const role = typeof req.query.role === 'string' ? req.query.role.trim() : '';
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const rawLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 10) : 5;

  if (role.length < 2 || city.length < 2) {
    return res.status(400).json({
      error: 'Both "role" and "city" query parameters are required.',
    });
  }

  try {
    const params = new URLSearchParams({
      engine: 'google_jobs',
      q: role,
      location: `${city}, India`,
      gl: 'in',
      hl: 'en',
      api_key: apiKey,
    });

    const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`);
    if (!response.ok) {
      return res.status(502).json({
        error: `SerpApi HTTP error: ${response.status} ${response.statusText}`,
      });
    }

    const data = await response.json();
    if (data.error) {
      return res.status(502).json({ error: `SerpApi error: ${data.error}` });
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

    // Cache on Vercel's CDN for 1 hour to protect your SerpApi free-tier credits
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');

    return res.status(200).json({
      role,
      city,
      source: 'Google Jobs via SerpApi',
      fetched_at: new Date().toISOString(),
      count: jobs.length,
      jobs,
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to fetch live jobs.',
    });
  }
};