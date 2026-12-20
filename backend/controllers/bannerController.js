const db = require('../config/database');

async function listActiveBanners(_req, res) {
  try {
    const result = await db.query(
      `SELECT id, title, image_url, link_url, sort_order
       FROM home_banners
       WHERE is_active = TRUE
       ORDER BY sort_order ASC, id ASC`
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error('List banners error:', err);
    res.status(500).json({ message: 'Failed to load banners' });
  }
}

async function adminListBanners(_req, res) {
  try {
    const result = await db.query(
      `SELECT * FROM home_banners ORDER BY sort_order ASC, id ASC`
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error('Admin list banners error:', err);
    res.status(500).json({ message: 'Failed to load banners' });
  }
}

async function adminCreateBanner(req, res) {
  try {
    const { title, image_url, link_url, sort_order, is_active } = req.body;
    if (!image_url || !String(image_url).trim()) {
      return res.status(400).json({ message: 'Image URL or upload is required' });
    }
    if (String(image_url).length > 2_500_000) {
      return res.status(400).json({ message: 'Image is too large (max ~1.8MB)' });
    }

    const result = await db.query(
      `INSERT INTO home_banners (title, image_url, link_url, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING *`,
      [
        (title || '').trim(),
        String(image_url).trim(),
        link_url ? String(link_url).trim() : null,
        Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0,
        is_active === false || is_active === 'false' ? false : true,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create banner error:', err);
    res.status(500).json({ message: 'Failed to create banner' });
  }
}

async function adminUpdateBanner(req, res) {
  try {
    const id = Number(req.params.id);
    const existing = await db.query(`SELECT * FROM home_banners WHERE id = $1`, [id]);
    if (!existing.rows[0]) return res.status(404).json({ message: 'Banner not found' });

    const cur = existing.rows[0];
    const {
      title = cur.title,
      image_url = cur.image_url,
      link_url = cur.link_url,
      sort_order = cur.sort_order,
      is_active = cur.is_active,
    } = req.body;

    if (!image_url || !String(image_url).trim()) {
      return res.status(400).json({ message: 'Image URL or upload is required' });
    }
    if (String(image_url).length > 2_500_000) {
      return res.status(400).json({ message: 'Image is too large (max ~1.8MB)' });
    }

    const result = await db.query(
      `UPDATE home_banners
       SET title = $1,
           image_url = $2,
           link_url = $3,
           sort_order = $4,
           is_active = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [
        String(title || '').trim(),
        String(image_url).trim(),
        link_url ? String(link_url).trim() : null,
        Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0,
        is_active === false || is_active === 'false' ? false : true,
        id,
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update banner error:', err);
    res.status(500).json({ message: 'Failed to update banner' });
  }
}

async function adminDeleteBanner(req, res) {
  try {
    const id = Number(req.params.id);
    const result = await db.query(`DELETE FROM home_banners WHERE id = $1 RETURNING id`, [id]);
    if (!result.rows[0]) return res.status(404).json({ message: 'Banner not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete banner error:', err);
    res.status(500).json({ message: 'Failed to delete banner' });
  }
}

module.exports = {
  listActiveBanners,
  adminListBanners,
  adminCreateBanner,
  adminUpdateBanner,
  adminDeleteBanner,
};
