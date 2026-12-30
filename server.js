const express = require('express');
const { Pool } = require('pg');
const path = require('path');
const app = express();
const PORT = 3000;

const db = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'criminal_code',
    password: '...',
    port: 5432
});

db.connect()
    .then(client => {
        console.log('Подключение к PostgreSQL успешно!');
        client.release();
    })
    .catch(err => {
        console.error('Ошибка подключения к PostgreSQL:', err.message);
    });

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/test-db', async (req, res) => {
    try {
        const result = await db.query(
            'SELECT COUNT(*) FROM uk_articles'
        );

        res.json({
            success: true,
            articlesCount: Number(result.rows[0].count)
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Ошибка получения данных' });
    }
});

app.get('/api/sections', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT
                s.id AS section_id,
                s.roman_number,
                s.title AS section_title,
                c.id AS chapter_id,
                c.chapter_number,
                c.title AS chapter_title
            FROM uk_sections s
            LEFT JOIN uk_chapters c ON c.section_id = s.id
            ORDER BY s.sort_order, c.sort_order
        `);

        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Ошибка получения разделов' });
    }
});

app.get('/api/chapters/:id/articles', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT id, article_number, title
            FROM uk_articles
            WHERE chapter_id = $1
            ORDER BY source_order
        `, [req.params.id]);

        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Ошибка получения статей' });
    }
});

app.get('/api/articles/:id', async (req, res) => {
    try {
        const partsResult = await db.query(`
            SELECT id, part_number, full_text
            FROM uk_article_parts
            WHERE article_id = $1
            ORDER BY sort_order
        `, [req.params.id]);

        const parts = [];

        for (const part of partsResult.rows) {
            const pointsResult = await db.query(`
                SELECT point_marker, full_text
                FROM uk_article_points
                WHERE part_id = $1
                ORDER BY sort_order
            `, [part.id]);

            parts.push({
                part_number: part.part_number,
                full_text: part.full_text,
                points: pointsResult.rows
            });
        }

        res.json(parts);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Ошибка получения статьи' });
    }
});

app.get('/api/search', async (req, res) => {
    try {
        const query = req.query.q?.trim();

        if (!query) {
            return res.json([]);
        }

        const result = await db.query(`
            SELECT
                a.id,
                a.article_number,
                a.title,
                c.id AS chapter_id,
                c.chapter_number,
                c.title AS chapter_title,
                s.roman_number,
                s.title AS section_title
            FROM uk_articles a
            JOIN uk_chapters c ON c.id = a.chapter_id
            JOIN uk_sections s ON s.id = c.section_id
            WHERE
                a.article_number ILIKE $1
                OR a.title ILIKE $1
                OR EXISTS (
                    SELECT 1
                    FROM uk_article_parts p
                    WHERE p.article_id = a.id
                    AND p.full_text ILIKE $1
                )
                OR EXISTS (
                    SELECT 1
                    FROM uk_article_parts p
                    JOIN uk_article_points pt ON pt.part_id = p.id
                    WHERE p.article_id = a.id
                    AND pt.full_text ILIKE $1
                )
            ORDER BY a.source_order
            LIMIT 100
        `, [`%${query}%`]);

        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Ошибка поиска' });
    }
});


app.listen(PORT, () => {
    console.log(`Сервер запущен: http://localhost:${PORT}`);
});
