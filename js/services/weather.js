export class WeatherService {
  static async getWeather() {
    try {
      const coords = await WeatherService.getCoordinates();
      if (!coords) return null;

      const { latitude, longitude } = coords;
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&timezone=auto`
      );
      if (!response.ok) {
        throw new Error(`Open-Meteo HTTP ${response.status}`);
      }
      const data = await response.json();
      if (!data || !data.current) return null;

      return {
        temp: Math.round(data.current.temperature_2m),
        code: data.current.weather_code,
        location: 'Current Location'
      };
    } catch (error) {
      console.warn('Weather fetch failed:', error);
      return null;
    }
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
