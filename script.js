const weatherDescriptions = {
  0: 'Clear sky', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Foggy', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle',
  55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
  71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Rain showers',
  81: 'Rain showers', 82: 'Heavy rain showers', 95: 'Thunderstorm',
  96: 'Thunderstorm with hail', 99: 'Severe thunderstorm'
};

const weatherIcons = {
  0: '☀', 1: '☀', 2: '◒', 3: '☁', 45: '≋', 48: '≋',
  51: '·', 53: '·', 55: '·', 61: '☂', 63: '☂', 65: '☂',
  71: '❄', 73: '❄', 75: '❄', 80: '☂', 81: '☂', 82: '☂',
  95: 'ϟ', 96: 'ϟ', 99: 'ϟ'
};

const elements = {
  heading: document.querySelector('#location-heading'),
  meta: document.querySelector('#location-meta'),
  summary: document.querySelector('#weather-summary'),
  temperature: document.querySelector('#current-temperature'),
  feels: document.querySelector('#feels-like'),
  icon: document.querySelector('#weather-icon'),
  humidity: document.querySelector('#humidity'),
  wind: document.querySelector('#wind'),
  airQuality: document.querySelector('#air-quality'),
  uv: document.querySelector('#uv-index'),
  forecast: document.querySelector('#forecast-list'),
  updated: document.querySelector('#updated-time'),
  timezone: document.querySelector('#timezone-label'),
  sunrise: document.querySelector('#sunrise'),
  sunset: document.querySelector('#sunset'),
  sunPosition: document.querySelector('#sun-position'),
  range: document.querySelector('#day-range'),
  precipitation: document.querySelector('#precipitation'),
  maxWind: document.querySelector('#max-wind'),
  coordinates: document.querySelector('#coordinates'),
  banner: document.querySelector('#status-banner')
};

function round(value) {
  return Math.round(value);
}

function formatTime(iso) {
  return new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

function getDayName(date, index) {
  if (index === 0) return 'Today';
  return new Intl.DateTimeFormat('en', { weekday: 'short' }).format(new Date(`${date}T12:00:00`));
}

function airQualityLabel(value) {
  if (value == null) return 'Unavailable';
  if (value <= 50) return 'Good';
  if (value <= 100) return 'Moderate';
  if (value <= 150) return 'Unhealthy';
  if (value <= 200) return 'Very high';
  return 'Hazardous';
}

function setLoading(isLoading) {
  document.querySelector('.dashboard').classList.toggle('loading', isLoading);
}

function showStatus(message) {
  elements.banner.textContent = message;
  elements.banner.hidden = !message;
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Weather service returned ${response.status}`);
  return response.json();
}

async function searchLocation(query) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
  const data = await fetchJson(url);
  if (!data.results?.length) throw new Error(`No location found for "${query}"`);
  return data.results[0];
}

async function loadLocation(location) {
  setLoading(true);
  showStatus('');

  try {
    const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
    weatherUrl.search = new URLSearchParams({
      latitude: location.latitude,
      longitude: location.longitude,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,wind_speed_10m_max,uv_index_max',
      timezone: 'auto',
      forecast_days: '7'
    });

    const airUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
    airUrl.search = new URLSearchParams({
      latitude: location.latitude,
      longitude: location.longitude,
      current: 'us_aqi',
      timezone: 'auto'
    });

    const [weather, air] = await Promise.all([
      fetchJson(weatherUrl),
      fetchJson(airUrl).catch(() => null)
    ]);

    const current = weather.current;
    const daily = weather.daily;
    const code = current.weather_code;

    elements.heading.textContent = location.name;
    elements.meta.textContent = [location.admin1, location.country].filter(Boolean).join(', ');
    elements.summary.textContent = weatherDescriptions[code] || 'Current conditions';
    elements.temperature.textContent = `${round(current.temperature_2m)}°`;
    elements.feels.textContent = `Feels like ${round(current.apparent_temperature)}°`;
    elements.icon.textContent = weatherIcons[code] || '◌';
    elements.humidity.textContent = `${round(current.relative_humidity_2m)}%`;
    elements.wind.textContent = `${round(current.wind_speed_10m)} km/h`;
    elements.uv.textContent = daily.uv_index_max?.[0] == null ? 'Unavailable' : round(daily.uv_index_max[0]);

    const aqi = air?.current?.us_aqi;
    elements.airQuality.textContent = aqi == null ? 'Unavailable' : `${round(aqi)} ${airQualityLabel(aqi)}`;

    elements.forecast.innerHTML = daily.time.map((date, index) => {
      const dayCode = daily.weather_code[index];
      return `<div class="forecast-day">
        <span class="day">${getDayName(date, index)}</span>
        <span class="icon" aria-hidden="true">${weatherIcons[dayCode] || '◌'}</span>
        <div class="temps"><strong>${round(daily.temperature_2m_max[index])}°</strong><span>${round(daily.temperature_2m_min[index])}°</span></div>
        <span class="rain">${daily.precipitation_probability_max[index] ?? 0}% rain</span>
      </div>`;
    }).join('');

    elements.range.textContent = `${round(daily.temperature_2m_max[0])}° / ${round(daily.temperature_2m_min[0])}°`;
    elements.precipitation.textContent = `${daily.precipitation_probability_max[0] ?? 0}%`;
    elements.maxWind.textContent = `${round(daily.wind_speed_10m_max[0])} km/h`;
    elements.coordinates.textContent = `${location.latitude.toFixed(2)}°, ${location.longitude.toFixed(2)}°`;
    elements.sunrise.textContent = formatTime(daily.sunrise[0]);
    elements.sunset.textContent = formatTime(daily.sunset[0]);

    const now = Date.now();
    const rise = new Date(daily.sunrise[0]).getTime();
    const set = new Date(daily.sunset[0]).getTime();
    const progress = Math.max(0, Math.min(1, (now - rise) / (set - rise)));
    elements.sunPosition.style.left = `${progress * 100}%`;
    elements.sunPosition.style.bottom = `${Math.sin(progress * Math.PI) * 54}px`;

    elements.timezone.textContent = weather.timezone_abbreviation || weather.timezone || 'Local time';
    elements.updated.textContent = `Updated ${new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(new Date())}`;
  } catch (error) {
    showStatus(error.message);
  } finally {
    setLoading(false);
  }
}

async function loadCity(query) {
  setLoading(true);
  showStatus('');
  try {
    const location = await searchLocation(query);
    await loadLocation(location);
  } catch (error) {
    showStatus(error.message);
  } finally {
    setLoading(false);
  }
}

document.querySelector('#search-form').addEventListener('submit', event => {
  event.preventDefault();
  const query = document.querySelector('#location-search').value.trim();
  if (query) loadCity(query);
});

document.querySelectorAll('[data-city]').forEach(button => {
  button.addEventListener('click', () => loadCity(button.dataset.city));
});

document.querySelector('#location-button').addEventListener('click', () => {
  if (!navigator.geolocation) {
    showStatus('Geolocation is not supported by this browser');
    return;
  }

  showStatus('Finding your location...');
  navigator.geolocation.getCurrentPosition(async position => {
    const location = {
      name: 'Current location',
      admin1: '',
      country: '',
      latitude: position.coords.latitude,
      longitude: position.coords.longitude
    };
    await loadLocation(location);
  }, error => {
    showStatus(error.code === 1 ? 'Location access was denied' : 'Could not determine your location');
  }, { enableHighAccuracy: true, timeout: 10000 });
});

loadCity('London');
