// Sunucu açıldığında AI otomasyon zamanlayıcısını başlatır (yalnızca Node çalışma zamanı).
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startScheduler } = await import('./lib/ai/runner');
    startScheduler();
  }
}
