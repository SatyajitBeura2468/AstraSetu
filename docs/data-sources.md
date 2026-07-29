# Data sources and freshness policy

| Domain | Source | Normal cache | Fallback |
| --- | --- | ---: | --- |
| Sun, Moon, planets, twilight | `astronomy-engine` local calculation | 60 seconds | Recalculate without weather |
| Observing weather | Open-Meteo Forecast API | 20 minutes | Last-good, then explicitly poor static conditions |
| Space weather | NOAA SWPC JSON products | 8–10 minutes | Last-good, then unavailable/quiet-safe static record |
| Launch windows | Launch Library 2 v2.3.0 | 30 minutes | Last-good, then empty list |
| ISS and AstroSat elements | CelesTrak OMM JSON | 60–90 minutes | Last-good, then empty list |
| Earth imagery | NASA EPIC natural imagery | 24 hours | Last-good, then no image |
| Atlas and mission archive | AstraSetu curated catalogue | 30 days | Bundled catalogue |

Satellite passes are geometry calculations from element sets. They do not guarantee naked-eye visibility. Launch windows are schedules, not guarantees. NOAA’s planetary indices do not imply local aurora visibility at low latitudes. NASA imagery is shown only with source and capture metadata.

The provider registry never silently upgrades fallback data into “live” data. UI freshness controls expose source, observed/fetched timestamps, cache age, and warnings.

Optional environment variables are documented in `.env.example`.
