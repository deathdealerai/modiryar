/**
 * مدیریار — جابه‌جایی کاربر (مدیر ⇄ معاون).
 * کاربر رمزدار فقط با رمز درست وارد می‌شود. اگر رمزی نباشد، یک لمس کافی است.
 */
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from './../lib/icons';
import { T, Sheet, Row, Button, Field, useTheme } from './ui';
import { useStore } from '../lib/store';
import { ROLE_LABEL } from '../lib/perm';

export function UserSwitchSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const { users, me, switchUser } = useStore();
  const [pinFor, setPinFor] = useState<string>('');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  const close = () => {
    setPinFor('');
    setPin('');
    setErr('');
    onClose();
  };

  const pick = (id: string, hasPin: boolean) => {
    if (id === me.id) return close();
    if (hasPin) {
      setPinFor(id);
      setPin('');
      setErr('');
      return;
    }
    const r = switchUser(id);
    if (!r.ok) setErr(r.error || 'ورود ناموفق');
    else close();
  };

  const submitPin = () => {
    const r = switchUser(pinFor, pin);
    if (!r.ok) {
      setErr(r.error || 'رمز درست نیست');
      setPin('');
      return;
    }
    close();
  };

  return (
    <Sheet visible={visible} onClose={close} title="کاربر فعال">
      <T size={12.5} color={theme.subtext} style={{ marginBottom: 12, lineHeight: 21 }}>
        دادهٔ مدرسه یکی است؛ فقط دسترسی و ردّ تغییرات بر اساس کاربر ثبت می‌شود.
      </T>

      {users.map((u) => {
        const isMe = u.id === me.id;
        return (
          <Pressable
            key={u.id}
            onPress={() => pick(u.id, !!u.pinHash)}
            accessibilityRole="button"
            accessibilityLabel={`ورود به‌عنوان ${u.name}`}
            style={({ pressed }) => ({
              flexDirection: 'row-reverse',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 12,
              paddingHorizontal: 12,
              borderRadius: 14,
              marginBottom: 8,
              backgroundColor: isMe ? theme.primarySoft : pressed ? theme.cardAlt : theme.card,
              borderWidth: 1,
              borderColor: isMe ? theme.primary : theme.border,
            })}
          >
            <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={u.role === 'owner' ? 'shield-checkmark-outline' : 'person-outline'} size={20} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <T size={14.5} weight="700" numberOfLines={1}>{u.name}</T>
              <T size={11.5} color={theme.muted} style={{ marginTop: 2 }}>
                {ROLE_LABEL[u.role]}
                {u.pinHash ? ' · رمزدار' : ' · بدون رمز'}
                {u.active ? '' : ' · غیرفعال'}
              </T>
            </View>
            {isMe ? <T size={11.5} weight="700" color={theme.primary}>فعال</T> : <Ionicons name="chevron-back" size={18} color={theme.muted} />}
          </Pressable>
        );
      })}

      {pinFor ? (
        <View style={{ marginTop: 6 }}>
          <Field
            label={`رمز ${users.find((u) => u.id === pinFor)?.name || ''}`}
            value={pin}
            onChangeText={(t) => setPin(t.replace(/[^0-9۰-۹]/g, ''))}
            placeholder="••••"
            keyboardType="number-pad"
            hint="رمز عددی ۴ تا ۸ رقمی"
          />
          {err ? <T size={12} color={theme.danger} style={{ marginBottom: 8 }}>{err}</T> : null}
          <Row gap={8} style={{ marginBottom: 4 }}>
            <Button label="ورود" onPress={submitPin} disabled={pin.length < 4} />
            <Button label="انصراف" variant="ghost" onPress={() => { setPinFor(''); setPin(''); setErr(''); }} />
          </Row>
        </View>
      ) : err ? (
        <T size={12} color={theme.danger} style={{ marginBottom: 8 }}>{err}</T>
      ) : null}
    </Sheet>
  );
}
