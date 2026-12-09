import { StyleSheet } from 'react-native';
import { C, SERIF, DRAWER_W } from './ui';

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  brand: { color: C.text, fontSize: 22, fontWeight: '900' },
  sub: { color: C.muted, fontSize: 11, marginTop: 2 },
  muted: { color: C.muted, fontSize: 13, textAlign: 'center', marginTop: 4 },
  header: {
    minHeight: 68, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8,
    borderBottomWidth: 1, borderBottomColor: C.line,
  },
  hBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hIcon: { color: C.cyan, fontSize: 22 },
  chip: {
    borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line,
    paddingVertical: 9, paddingHorizontal: 12,
  },
  chipOn: { borderColor: C.cyan, backgroundColor: '#12324D' },
  chipText: { color: C.text, fontSize: 12 },
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 8, flexWrap: 'wrap' },
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  hello: { color: C.text, fontSize: 23, fontWeight: '900', textAlign: 'center' },
  helloSub: { color: C.muted, fontSize: 15, marginTop: 10, marginBottom: 26 },
  cards: { flexDirection: 'row', gap: 12, width: '100%' },
  cardBtn: {
    flex: 1, minHeight: 96, backgroundColor: C.card, borderRadius: 18,
    borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center',
  },
  cardIcon: { fontSize: 26, marginBottom: 8 },
  cardText: { color: C.text, fontWeight: '700' },

  // Mesajlar (Claude üslubu: AI cavabı balonsuz, serif yazı)
  row: { flexDirection: 'row', marginBottom: 18 },
  rowUser: { justifyContent: 'flex-end' },
  rowAi: { marginBottom: 22 },
  bUser: { maxWidth: '85%', backgroundColor: C.card, borderRadius: 20, paddingVertical: 10, paddingHorizontal: 15 },
  userText: { color: C.text, fontSize: 15.5, lineHeight: 22 },
  aiText: { color: C.text, fontSize: 16.5, lineHeight: 27, fontFamily: SERIF },
  img: { width: 200, height: 150, borderRadius: 10, marginBottom: 8 },

  preview: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 6 },
  thumb: { width: 54, height: 54, borderRadius: 8 },
  composerArea: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 8 },
  size: { color: C.muted, fontSize: 12, marginBottom: 8 },
  composer: {
    minHeight: 56, maxHeight: 140, flexDirection: 'row', alignItems: 'center',
    borderRadius: 28, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.panel,
    paddingHorizontal: 8,
  },
  iconBtn: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' },
  plusBtn: {
    width: 38, height: 38, borderRadius: 19, marginRight: 4,
    borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center',
  },
  plusIcon: { color: C.cyan, fontSize: 26, lineHeight: 29, fontWeight: '300' },
  plusMenu: {
    alignSelf: 'flex-start', backgroundColor: C.card, borderRadius: 16,
    borderWidth: 1, borderColor: C.line, paddingVertical: 4, marginBottom: 8,
  },
  plusItem: { paddingVertical: 12, paddingHorizontal: 16 },
  plusItemText: { color: C.text, fontSize: 15 },
  micIcon: { fontSize: 20 },
  input: { flex: 1, color: C.text, fontSize: 15, maxHeight: 110, paddingVertical: 10, paddingHorizontal: 6 },
  send: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  sendIcon: { color: C.cyan, fontSize: 22 },
  footer: { color: '#71829D', fontSize: 10, textAlign: 'center', marginTop: 8 },

  // Yan menyu
  drawer: {
    position: 'absolute', top: 0, bottom: 0, left: 0, width: DRAWER_W,
    backgroundColor: C.panel, borderRightWidth: 1, borderRightColor: C.line,
    paddingTop: 18, paddingHorizontal: 14, paddingBottom: 14,
  },
  drawerTitle: { color: C.text, fontSize: 24, fontWeight: '900', marginBottom: 16, fontFamily: SERIF },
  newBtn: {
    borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line,
    paddingVertical: 12, alignItems: 'center', marginBottom: 18,
  },
  newBtnText: { color: C.cyan, fontWeight: '700', fontSize: 14 },
  drawerLabel: { color: C.muted, fontSize: 12, marginBottom: 8, marginLeft: 4 },
  drawerEmpty: { color: C.muted, fontSize: 13, marginLeft: 4, marginTop: 6 },
  chatItem: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 12,
    paddingVertical: 11, paddingLeft: 12, paddingRight: 4,
  },
  chatItemOn: { backgroundColor: C.card },
  chatTitle: { color: C.text, fontSize: 15 },
  delBtn: { width: 34, height: 28, alignItems: 'center', justifyContent: 'center' },
  delText: { color: C.muted, fontSize: 14 },
  settings: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12, marginTop: 8 },
  settingsBtn: {
    borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 14, marginTop: 6,
  },
  settingsBtnText: { color: C.text, fontSize: 15 },
});
    
