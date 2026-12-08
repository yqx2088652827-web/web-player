const axios = require('axios');
const db = require('../db');
const config = require('../config');

class Scraper {
  constructor() {
    this.baseUrl = 'https://api.themoviedb.org/3';
    this.imageBase = 'https://image.tmdb.org/t/p';
    this.lang = 'zh-CN';
  }

  _getApiKey() {
    // Check DB first (set via settings page), then config (.env)
    try {
      const row = db.queryOne(`SELECT value FROM settings WHERE key = 'tmdb_api_key'`);
      if (row && row.value) return row.value;
    } catch {}
    return this._getApiKey() || '';
  }

  isConfigured() {
    return !!this._getApiKey();
  }

  parseFileName(fileName) {
    const nameWithoutExt = fileName.replace(/\.[^.]+$/, '');
    let title = nameWithoutExt;
    let year = null;
    let season = null;
    let episode = null;

    const yearMatch = nameWithoutExt.match(/[.\s\[\(]?((?:19|20)\d{2})[.\s\]\)]?/);
    if (yearMatch) {
      year = parseInt(yearMatch[1], 10);
      title = title.replace(yearMatch[0], ' ').trim();
    }

    const tvMatch = nameWithoutExt.match(/[.\s]S(\d{1,2})E(\d{1,2})/i);
    if (tvMatch) {
      season = parseInt(tvMatch[1], 10);
      episode = parseInt(tvMatch[2], 10);
      title = title.replace(tvMatch[0], ' ').trim();
    }

    title = title
      .replace(/[.\s]+/g, ' ')
      .replace(/\b(1080p|720p|2160p|4K|HDR|BluRay|WEBRip|WEB-DL|x264|x265|HEVC|AC3|DTS)\b/gi, '')
      .replace(/\s+/g, ' ')
      .replace(/[\(\)\[\]]/g, '')
      .trim();

    return { title, year, season, episode, isTvShow: season !== null };
  }

  async _request(method, path, params = {}) {
    const url = `${this.baseUrl}${path}`;
    try {
      const res = await axios({
        method,
        url,
        params,
        timeout: 10000,
        headers: { Authorization: `Bearer ${this._getApiKey()}` },
      });
      return res.data;
    } catch (err) {
      if (err.code === 'ECONNABORTED') {
        console.error(`[Scraper] TMDB timeout: ${url}`);
      } else if (err.response?.status === 401) {
        console.error(`[Scraper] TMDB API Key invalid`);
      } else {
        console.error(`[Scraper] TMDB error ${err.response?.status || err.message}: ${url}`);
      }
      return null;
    }
  }

  async searchMovie(title, year = null) {
    if (!this.isConfigured()) return null;
    const params = { query: title, language: this.lang, include_adult: false };
    if (year) params.year = year;
    const data = await this._request('get', '/search/movie', params);
    return data?.results || [];
  }

  async searchTv(title, year = null) {
    if (!this.isConfigured()) return null;
    const params = { query: title, language: this.lang };
    if (year) params.first_air_date_year = year;
    const data = await this._request('get', '/search/tv', params);
    return data?.results || [];
  }

  async getMovieDetail(tmdbId) {
    if (!this.isConfigured()) return null;
    const data = await this._request('get', `/movie/${tmdbId}`, {
      language: this.lang, append_to_response: 'credits',
    });
    return data ? this._formatMovieData(data) : null;
  }

  async getTvDetail(tmdbId, season = null, episode = null) {
    if (!this.isConfigured()) return null;
    const data = await this._request('get', `/tv/${tmdbId}`, {
      language: this.lang, append_to_response: 'credits',
    });
    return data ? this._formatTvData(data, season, episode) : null;
  }

  async scrapeVideo(videoId) {
    const video = db.queryOne(`SELECT * FROM videos WHERE id = ?`, [videoId]);
    if (!video) throw new Error(`Video ${videoId} not found`);

    const parsed = this.parseFileName(video.file_name);
    let metadata = null;

    if (parsed.isTvShow) {
      const results = await this.searchTv(parsed.title, parsed.year);
      if (results && results.length > 0) {
        metadata = await this.getTvDetail(results[0].id, parsed.season, parsed.episode);
      }
    } else {
      const results = await this.searchMovie(parsed.title, parsed.year);
      if (results && results.length > 0) {
        let bestMatch = results[0];
        if (parsed.year) {
          const exactYear = results.find(r => r.release_date && r.release_date.startsWith(String(parsed.year)));
          if (exactYear) bestMatch = exactYear;
        }
        metadata = await this.getMovieDetail(bestMatch.id);
      }
    }

    if (metadata) {
      this._saveMetadata(videoId, metadata, parsed);
      return metadata;
    }
    return null;
  }

  _saveMetadata(videoId, data, parsed) {
    const sql = `
      INSERT INTO metadata (video_id, title_cn, title_origin, year, genre, director, cast, plot, country, rating, poster_url, backdrop_url, tmdb_id, media_type, season, episode, scraped_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(video_id) DO UPDATE SET
        title_cn = excluded.title_cn, title_origin = excluded.title_origin, year = excluded.year,
        genre = excluded.genre, director = excluded.director, cast = excluded.cast,
        plot = excluded.plot, country = excluded.country, rating = excluded.rating,
        poster_url = excluded.poster_url, backdrop_url = excluded.backdrop_url,
        tmdb_id = excluded.tmdb_id, media_type = excluded.media_type,
        season = excluded.season, episode = excluded.episode,
        scraped_at = datetime('now'), updated_at = datetime('now')
    `;

    db.execute(sql, [
      videoId,
      data.titleCn || parsed.title,
      data.titleOrigin || '',
      data.year || null,
      JSON.stringify(data.genre || []),
      JSON.stringify(data.director || []),
      JSON.stringify(data.cast || []),
      data.plot || '',
      data.country || '',
      data.rating || 0,
      data.posterUrl || '',
      data.backdropUrl || '',
      data.tmdbId || null,
      data.mediaType || 'unknown',
      parsed.season,
      parsed.episode,
    ]);
  }

  _formatMovieData(data) {
    const credits = data.credits || {};
    return {
      titleCn: data.title,
      titleOrigin: data.original_title,
      year: data.release_date ? parseInt(data.release_date, 10) : null,
      genre: (data.genres || []).map(g => g.name),
      director: (credits.crew || []).filter(c => c.job === 'Director').map(c => c.name),
      cast: (credits.cast || []).slice(0, 10).map(c => c.name),
      plot: data.overview || '',
      country: (data.production_countries || []).map(c => c.name).join(', '),
      rating: data.vote_average || 0,
      posterUrl: data.poster_path ? `${this.imageBase}/w500${data.poster_path}` : '',
      backdropUrl: data.backdrop_path ? `${this.imageBase}/original${data.backdrop_path}` : '',
      tmdbId: data.id,
      mediaType: 'movie',
    };
  }

  _formatTvData(data, season, episode) {
    const credits = data.credits || {};
    return {
      titleCn: data.name,
      titleOrigin: data.original_name,
      year: data.first_air_date ? parseInt(data.first_air_date, 10) : null,
      genre: (data.genres || []).map(g => g.name),
      director: [],
      cast: (credits.cast || []).slice(0, 10).map(c => c.name),
      plot: data.overview || '',
      country: (data.origin_country || []).join(', '),
      rating: data.vote_average || 0,
      posterUrl: data.poster_path ? `${this.imageBase}/w500${data.poster_path}` : '',
      backdropUrl: data.backdrop_path ? `${this.imageBase}/original${data.backdrop_path}` : '',
      tmdbId: data.id,
      mediaType: 'tv',
      season,
      episode,
    };
  }
}

module.exports = new Scraper();
