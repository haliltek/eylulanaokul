/** Hafif olay yayıcı: veritabanı katmanından, AI modülünü yüklemeden (tembel import) otomasyonları tetikler. */
import type { EventName } from './autoStore';

export function emitEvent(event: EventName, payload: unknown): void {
  // Yanıtı geciktirmemek için arka planda; hata sitenin çalışmasını etkilemez
  setTimeout(() => {
    import('./runner').then((m) => m.fireEvent(event, payload)).catch((e) => console.error('[ai] olay hatası', e));
  }, 0);
}
