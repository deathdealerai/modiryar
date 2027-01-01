/**
 * محافظ خطا — نسخهٔ ۱٫۰٫۱۰
 *
 * قبلاً هر خطای رندر یا رویداد، صفحهٔ سفید می‌داد و مدیر هیچ راهی نداشت
 * جز بستن برنامه (و اگر خطا هنگام ذخیره بود، نمی‌دانست چه شد).
 * اکنون: پیام فارسی روشن + دکمهٔ «تلاش دوباره» + ذخیرهٔ خطا برای پیگیری.
 */
import React from 'react';
import { Platform, View } from 'react-native';
import { useTheme } from './kit/hooks';
import { T, Card, Button } from './ui';
import { flushSectionWrites } from '../lib/store/persistence';
import { flushWrites, saveJSONStrict, loadJSON } from '../lib/storage';

type Props = { children: React.ReactNode };
type State = { error: Error | null; details: boolean; saved: boolean };

const CRASH_KEY = 'modiryar.crashlog.v1';

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, details: false, saved: false };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const entry = {
      message: String(error?.message || error),
      stack: String(error?.stack || '').slice(0, 4000),
      componentStack: String(info?.componentStack || '').slice(0, 4000),
      at: new Date().toISOString(),
    };
    void (async () => {
      const prev = await loadJSON<any[]>(CRASH_KEY, []);
      const list = Array.isArray(prev) ? prev.slice(-9) : [];
      list.push(entry);
      const ok = await saveJSONStrict(CRASH_KEY, list);
      if (ok) this.setState({ saved: true });
    })();
  }

  private retry = async () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      // React.lazy caches rejected imports for the lifetime of the document.
      await Promise.all([flushWrites(), flushSectionWrites()]);
      window.location.reload();
    } else this.setState({ error: null, details: false, saved: false });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return <CrashNotice message={String(error.message || error).slice(0, 240)} saved={this.state.saved}
      details={this.state.details} onToggle={() => this.setState(s => ({ details: !s.details }))} onRetry={this.retry} />;
  }
}

function CrashNotice({ message, details, saved, onRetry, onToggle }: {
  message: string; details: boolean; saved: boolean; onRetry: () => void; onToggle: () => void;
}) {
  const theme = useTheme();
  return <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
    <Card style={{ width: '100%', maxWidth: 460 }}>
      <T variant="heading" center>نمایش این صفحه ممکن نشد</T>
      <T variant="prose" center style={{ marginVertical: 12 }}>برای باز کردن دوبارهٔ صفحه تلاش کنید. اگر خطا تکرار شد، جزئیات فنی را برای پیگیری ببینید.</T>
      <Button label="تلاش دوباره" onPress={onRetry} />
      <Button label={details ? 'بستن جزئیات فنی' : 'نمایش جزئیات فنی'} onPress={onToggle} variant="ghost" style={{ marginTop: 8 }} />
      {details && <View style={{ marginTop: 12 }}><T size={13} selectable>{message}</T>
        {saved && <T size={12} color={theme.subtext}>گزارش خطا روی این دستگاه ذخیره شد.</T>}</View>}
    </Card>
  </View>;
}
