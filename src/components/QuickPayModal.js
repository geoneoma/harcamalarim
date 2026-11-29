import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING, TABULAR_STYLE, getWalletColors } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import {
  formatInputFromKurus,
  parseAmountToKurus,
  sanitizeMoneyInput,
} from '../utils/format';
import MoneyText from './MoneyText';

export default function QuickPayModal({ visible, quickButton, onClose }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const {
    wallets,
    creditCards,
    cardSummaryMap,
    createIncomeOrExpense,
    createTransfer,
    createCardPurchase,
  } = useFinance();

  const [amountText, setAmountText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible && quickButton) {
      setAmountText(
        quickButton.amount_kurus > 0
          ? formatInputFromKurus(quickButton.amount_kurus)
          : ''
      );
      setSubmitting(false);
    }
  }, [visible, quickButton]);

  const parsedKurus = useMemo(
    () => parseAmountToKurus(amountText),
    [amountText]
  );

  if (!quickButton) return null;

  const isTransfer = quickButton.type === 'transfer';

  const handleSelectWallet = async (wallet) => {
    if (!parsedKurus || parsedKurus <= 0) {
      Alert.alert('Tutar Gerekli', 'Lütfen sıfırdan büyük bir tutar giriniz.');
      return;
    }

    setSubmitting(true);
    try {
      if (isTransfer) {
        const targetId =
          quickButton.default_target_wallet_id &&
          quickButton.default_target_wallet_id !== wallet.id
            ? quickButton.default_target_wallet_id
            : wallets.find((w) => w.id !== wallet.id)?.id;

        if (!targetId) {
          throw new Error('Hedef cüzdan bulunamadı.');
        }

        await createTransfer({
          sourceWalletId: wallet.id,
          targetWalletId: targetId,
          amountKurus: parsedKurus,
          title: quickButton.label,
        });
      } else {
        await createIncomeOrExpense({
          type: quickButton.type,
          walletId: wallet.id,
          amountKurus: parsedKurus,
          categoryKey: quickButton.category_key,
          title: quickButton.label,
        });
      }
      onClose();
    } catch (err) {
      Alert.alert('Hata', err.message || 'İşlem kaydedilemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectCard = async (card) => {
    if (!parsedKurus || parsedKurus <= 0) {
      Alert.alert('Tutar Gerekli', 'Lütfen sıfırdan büyük bir tutar giriniz.');
      return;
    }
    setSubmitting(true);
    try {
      await createCardPurchase({
        cardId: card.id,
        title: quickButton.label,
        categoryKey: quickButton.category_key,
        totalAmountKurus: parsedKurus,
        installmentCount: 1,
        purchaseDate: new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      Alert.alert('Hata', err.message || 'Kart harcaması kaydedilemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.backdrop, { backgroundColor: c.overlay }]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.card,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View
                style={[styles.iconBox, { backgroundColor: c.surfaceElevated }]}
              >
                <MaterialCommunityIcons
                  name={quickButton.icon || 'flash-outline'}
                  size={20}
                  color={c.primary}
                />
              </View>
              <View>
                <Text style={[styles.title, { color: c.textPrimary }]}>
                  {quickButton.label}
                </Text>
                <Text style={[styles.subtitle, { color: c.textSecondary }]}>
                  Ödeme yöntemini seçin
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={[styles.closeBtn, { backgroundColor: c.surfaceElevated }]}
            >
              <MaterialCommunityIcons
                name="close"
                size={18}
                color={c.textSecondary}
              />
            </Pressable>
          </View>

          <View
            style={[
              styles.amountWrap,
              { backgroundColor: c.surfaceElevated, borderColor: c.border },
            ]}
          >
            <Text style={[styles.currency, { color: c.primary }]}>₺</Text>
            <TextInput
              value={amountText}
              onChangeText={(t) => setAmountText(sanitizeMoneyInput(t))}
              keyboardType="decimal-pad"
              placeholder="0,00"
              placeholderTextColor={c.textMuted}
              selectTextOnFocus
              style={[
                styles.amountInput,
                { color: c.textPrimary },
                TABULAR_STYLE,
              ]}
            />
          </View>

          <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
            <Text style={[styles.groupLabel, { color: c.textMuted }]}>
              CÜZDANLAR
            </Text>
            {wallets.map((w) => {
              const pal = getWalletColors(theme, w.color_key);
              return (
                <Pressable
                  key={`w-${w.id}`}
                  disabled={submitting}
                  onPress={() => handleSelectWallet(w)}
                  style={({ pressed }) => [
                    styles.methodRow,
                    {
                      backgroundColor: c.surfaceElevated,
                      borderColor: c.borderSubtle,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <View style={styles.methodLeft}>
                    <MaterialCommunityIcons
                      name={w.icon}
                      size={18}
                      color={pal.color}
                    />
                    <Text style={[styles.methodName, { color: c.textPrimary }]}>
                      {w.name}
                    </Text>
                  </View>
                  <MoneyText
                    kurus={w.balance_kurus}
                    weight="bold"
                    style={[styles.methodBal, { color: c.textSecondary }]}
                  />
                </Pressable>
              );
            })}

            {quickButton.type === 'expense' && creditCards.length > 0 ? (
              <>
                <Text
                  style={[
                    styles.groupLabel,
                    { color: c.textMuted, marginTop: SPACING.sm },
                  ]}
                >
                  KREDİ KARTLARI (TEK ÇEKİM)
                </Text>
                {creditCards.map((card) => {
                  const summary = cardSummaryMap[card.id];
                  const pal = getWalletColors(theme, card.color_key);
                  return (
                    <Pressable
                      key={`c-${card.id}`}
                      disabled={submitting}
                      onPress={() => handleSelectCard(card)}
                      style={({ pressed }) => [
                        styles.methodRow,
                        {
                          backgroundColor: c.surfaceElevated,
                          borderColor: c.borderSubtle,
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}
                    >
                      <View style={styles.methodLeft}>
                        <MaterialCommunityIcons
                          name="credit-card-outline"
                          size={18}
                          color={pal.color}
                        />
                        <Text
                          style={[styles.methodName, { color: c.textPrimary }]}
                        >
                          {card.name}
                        </Text>
                      </View>
                      <MoneyText
                        kurus={summary?.availableLimitKurus ?? card.credit_limit_kurus}
                        weight="bold"
                        style={[styles.methodBal, { color: c.safe }]}
                      />
                    </Pressable>
                  );
                })}
              </>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.xl,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 17,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    height: 52,
    marginBottom: SPACING.md,
  },
  currency: {
    fontFamily: FONTS.extraBold,
    fontSize: 22,
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 22,
    paddingVertical: 0,
  },
  listScroll: {
    maxHeight: 300,
  },
  groupLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: SPACING.sm,
  },
  methodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  methodName: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
  },
  methodBal: {
    fontSize: 13,
  },
});
