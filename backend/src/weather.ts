export interface CurrentWeather {
  temperatureCelsius: number
  fetchedAt: string
}

export async function fetchCurrentTemperature(lat: number, lon: number): Promise<CurrentWeather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m&timezone=auto`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}: ${res.statusText}`)
  const data = (await res.json()) as { current: { temperature_2m: number; time: string } }
  return {
    temperatureCelsius: data.current.temperature_2m,
    fetchedAt: data.current.time,
  }
}
