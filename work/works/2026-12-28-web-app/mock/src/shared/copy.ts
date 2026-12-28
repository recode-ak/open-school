/**
 * Скопировать текст. По адресу `http://192.168…` буфер обмена браузер не даёт
 * (нужен https), поэтому есть запасной путь через выделение.
 */
export const copyText = async (text: string): Promise<boolean> => {
  if (navigator.clipboard && isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Нет разрешения — пробуем выделением.
    }
  }
  const active = document.activeElement;
  const area = document.createElement('textarea');
  area.value = text;
  area.readOnly = true;
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.append(area);
  area.select();
  area.setSelectionRange(0, text.length);
  const copied = document.execCommand('copy');
  area.remove();
  if (active instanceof HTMLElement) active.focus({ preventScroll: true });
  return copied;
};
