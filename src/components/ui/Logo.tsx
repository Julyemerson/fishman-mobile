import { Image, ImageStyle, StyleProp, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { IS_DEV_ENVIRONMENT } from '@/config/environment';
import { colors, fonts } from '@/theme';

const logo = require('@/assets/logo_pintinho.webp');

interface LogoProps {
  style: StyleProp<ImageStyle>;
  /** Faixa "AMBIENTE DE TESTE" (grande) ou só "DEV" (logo pequena do cabeçalho). */
  size?: 'large' | 'small';
  accessibilityLabel?: string;
}

/** Logo do app. Fora de produção, leva uma faixa avisando que é o ambiente de teste. */
export function Logo({ style, size = 'small', accessibilityLabel }: LogoProps) {
  const image = (
    <Image
      source={logo}
      style={style}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityIgnoresInvertColors
    />
  );

  if (!IS_DEV_ENVIRONMENT) return image;

  const large = size === 'large';
  return (
    <View
      accessible
      accessibilityLabel={`${accessibilityLabel ?? 'Logo'}. Ambiente de teste (dev), não são os alimentadores reais.`}>
      {image}
      <View style={[styles.ribbon, large ? styles.ribbonLarge : styles.ribbonSmall]}>
        <AppText style={large ? styles.textLarge : styles.textSmall} color={colors.onPrimary}>
          {large ? 'AMBIENTE DE TESTE · DEV' : 'DEV'}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ribbon: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    backgroundColor: colors.error,
  },
  ribbonLarge: {
    bottom: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  ribbonSmall: {
    bottom: 0,
    borderRadius: 3,
  },
  // Exceção à regra de 15px: a faixa da logo pequena tem 48px de largura.
  textSmall: {
    fontFamily: fonts.black,
    fontSize: 11,
    lineHeight: 14,
  },
  textLarge: {
    fontFamily: fonts.black,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.5,
  },
});
