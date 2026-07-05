const BASE_URL = 'https://api.open-meteo.com/v1/forecast'

export interface CurrentWeather {
  temperatureCelsius: number
  fetchedAt: string
}

export async function fetchCurrentTemperature(
  lat: number,
  lon: number,
): Promise<CurrentWeather> {
  const url = `${BASE_URL}?latitude=${lat}&longitude=${lon}&current=temperature_2m&timezone=auto`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}: ${res.statusText}`)
  const data = await res.json()
  return {
    temperatureCelsius: data.current.temperature_2m as number,
    fetchedAt: data.current.time as string,
  }
}

export async function fetchAllTemperatures(
  stations: Array<{ id: string; lat: number; lon: number }>,
): Promise<Map<string, CurrentWeather | Error>> {
  const results = await Promise.allSettled(
    stations.map((s) => fetchCurrentTemperature(s.lat, s.lon)),
  )

  const map = new Map<string, CurrentWeather | Error>()
  stations.forEach((s, i) => {
    const result = results[i]
    map.set(s.id, result.status === 'fulfilled' ? result.value : result.reason)
  })
  return map
}
