export interface MacroDroidCommand {
  action: 'call' | 'message';
  messenger?: string;
  contact?: string;
  text?: string;
}

function detectMessenger(text: string): string {
  const t = text.toLowerCase();
  if (t.includes('телегр') || t.includes('telegram')) return 'Telegram';
  if (t.includes('вотсап') || t.includes('whatsapp') || t.includes('ватсап')) return 'WhatsApp';
  if (t.includes('вибер') || t.includes('viber')) return 'Viber';
  if (t.includes('макс') || t.includes('max')) return 'Max';
  return 'SMS';
}

/** Определяет команду для телефона в тексте пользователя (позвонить / написать сообщение). */
export function detectPhoneCommand(text: string): MacroDroidCommand | null {
  const t = text.toLowerCase().trim();

  const callMatch = t.match(/(?:позвони|набери|вызови)\s+(.+)/);
  if (callMatch) {
    const raw = callMatch[1].replace(/[.,!]+$/, '').trim();
    const byWhats = raw.match(/(?:по|через|в)\s+(?:телеграм|telegram|вотсап|whatsapp|ватсап|вибер|viber)\s+(.+)/);
    if (byWhats) {
      return {
        action: 'call',
        messenger: detectMessenger(t),
        contact: byWhats[1].replace(/[.,!]+$/, '').trim(),
      };
    }
    return { action: 'call', contact: raw };
  }

  const msgMatch = t.match(/(?:напиши|отправь|напиши(?:те)?\s+сообщение|сообщение)\s+(.+)/);
  if (msgMatch && /напиши|отправь/.test(t)) {
    const raw = msgMatch[1].trim();
    const messenger = detectMessenger(t);
    // формат: "напиши Маше в телеграм привет" или "напиши Маше привет"
    const toMatch = raw.match(/^(.+?)(?:\s+(?:в|по|через)\s+(?:телеграм|telegram|вотсап|whatsapp|ватсап|вибер|viber))?\s+(.+)$/);
    if (toMatch) {
      const contact = toMatch[1].replace(/(е|у|ой|е\b)$/i, (m) => m).replace(/[.,!]+$/, '').trim();
      const message = toMatch[2].replace(/[.,!]+$/, '').trim();
      if (contact && message) {
        return { action: 'message', messenger, contact, text: message };
      }
    }
    return { action: 'message', messenger, text: raw };
  }

  return null;
}

/** Отправляет команду на вебхук MacroDroid. */
export async function sendMacroDroid(url: string, command: MacroDroidCommand): Promise<{ ok: boolean; error?: string }> {
  if (!url || url.includes('localhost')) {
    return { ok: false, error: 'Вебхук MacroDroid не настроен (укажите URL в Настройках)' };
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    });
    if (res.ok) return { ok: true };
    return { ok: false, error: `${res.status} ${res.statusText}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

