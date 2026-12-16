import { describe, expect, it } from 'vitest'
import { parametrosDeUrl } from './url'

describe('parametrosDeUrl', () => {
  it('lee el código de la query', () => {
    const p = parametrosDeUrl('sifel://auth/callback?code=abc-123')
    expect(p.get('code')).toBe('abc-123')
  })

  it('lee el error del fragmento, con espacios y caracteres escapados', () => {
    const p = parametrosDeUrl(
      'sifel://auth/callback#error=access_denied&error_description=Signups+not+allowed%20for%20this%20instance',
    )
    expect(p.get('error')).toBe('access_denied')
    expect(p.get('error_description')).toBe('Signups not allowed for this instance')
  })

  it('junta la query y el fragmento', () => {
    const p = parametrosDeUrl('sifel://auth/callback?code=x#state=y')
    expect(p.get('code')).toBe('x')
    expect(p.get('state')).toBe('y')
  })

  it('sin parámetros, o con un escape roto, no falla', () => {
    expect(parametrosDeUrl('sifel://auth/callback').size).toBe(0)
    expect(parametrosDeUrl('sifel://x?a=%E0%A4%A').get('a')).toBe('%E0%A4%A')
  })
})
