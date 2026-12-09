export class WeatherService {
  static async getWeather() {
    try {
      const coords = await WeatherService.getCoordinates();
      if (!coords) return null;

      const { latitude, longitude } = coords;
      const [weatherResp, locationName] = await Promise.all([
        fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&timezone=auto`
        ),
        WeatherService.getLocationName(latitude, longitude)
      ]);

      if (!weatherResp.ok) {
        throw new Error(`Open-Meteo HTTP ${weatherResp.status}`);
      }
      const data = await weatherResp.json();
      if (!data || !data.current) return null;

      return {
        temp: Math.round(data.current.temperature_2m),
        code: data.current.weather_code,
        location: locationName
      };
    } catch (error) {
      console.warn('Weather fetch failed:', error);
      return null;
    }
  }

  static async getLocationName(latitude, longitude) {
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=14&addressdetails=1`
      );
      if (resp.ok) {
        const data = await resp.json();
        const addr = data && data.address ? data.address : {};
        const city =
          addr.city || addr.town || addr.village || addr.municipality || addr.county || '';
        const area =
          addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || '';

        if (city && area && city !== area) {
          return `${city}, ${area}`;
        }
        if (city && addr.state) {
          return `${city}, ${addr.state}`;
        }
        if (city || area) {
          return city || area;
        }
      }
    } catch (error) {
      console.warn('Nominatim reverse geocode failed:', error);
    }

    try {
      const resp = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
      );
      if (resp.ok) {
        const data = await resp.json();
        const city = data.city || '';
        const locality = data.locality || '';
        if (city && locality && city !== locality) {
          return `${city}, ${locality}`;
        }
        if (city || locality || data.principalSubdivision) {
          return city || locality || data.principalSubdivision;
        }
      }
    } catch (error) {
      console.warn('BigDataCloud reverse geocode failed:', error);
    }

    return 'Current Location';
  }

  static getCoordinates() {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
        },
        (error) => {
          console.warn('Geolocation unavailable:', error.message);
          resolve(null);
        },
        { timeout: 5000 }
      );
    });
  }

  static getWeatherIcon(code) {
    if (code === 0) return 'fa-sun';
    if (code >= 1 && code <= 3) return 'fa-cloud-sun';
    if (code >= 45 && code <= 48) return 'fa-smog';
    if (code >= 51 && code <= 67) return 'fa-cloud-rain';
    if (code >= 71 && code <= 77) return 'fa-snowflake';
    if (code >= 80 && code <= 82) return 'fa-cloud-showers-heavy';
    if (code >= 95) return 'fa-bolt';
    return 'fa-cloud';
  }

  static getWeatherDesc(code) {
    if (code === 0) return 'Clear Skies';
    if (code >= 1 && code <= 3) return 'Partly Cloudy';
    if (code >= 45 && code <= 48) return 'Foggy';
    if (code >= 51 && code <= 67) return 'Rainy';
    if (code >= 71 && code <= 77) return 'Snowing';
    if (code >= 80 && code <= 82) return 'Heavy Rain';
    if (code >= 95) return 'Thunderstorm';
    return 'Cloudy';
  }
}
