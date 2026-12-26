import { StyleSheet } from 'react-native';

const styles = StyleSheet.create({
  bar: {
    height: 76,
    paddingTop: 6,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
    elevation: 12,
    shadowColor: '#172B4D',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
  },
  item: {
    paddingTop: 1,
  },
  label: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    marginTop: 1,
  },
  iconSlot: {
    width: 42,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  activeIconSlot: {
    backgroundColor: '#EFF6FF',
  },
  icon: {
    width: 21,
    height: 21,
    resizeMode: 'contain',
  },
});

export default styles;
