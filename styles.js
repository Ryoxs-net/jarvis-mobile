import { StyleSheet } from 'react-native';
import { C, DRAWER_W } from './ui';

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  card: { flex: 1, backgroundColor: C.card, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  brand: { color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 18 },
  muted: { color: C.muted, fontSize: 13, textAlign: 'center', marginTop: 4 },

  // Başlıq
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  logoBox: { width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(52,214,192,0.12)', borderWidth: 1, borderColor: 'rgba(52,214,192,0.35)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: 19, fontWeight: '800', letterSpacing: 0.5 },
  subtitle: { color: C.muted, fontSize: 12.5, marginTop: 1 },
  activeBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(52,214,192,0.14)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 8 },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.teal, marginRight: 5 },
  activeText: { color: C.teal, fontSize: 11.5, fontWeight: '600' },
  hBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },

  // Rejim sekmələri
  tabsRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  tabs: { flex: 1, flexDirection: 'row', backgroundColor: C.glass, borderRadius: 16, padding: 3 },
  tab: { flex: 1, paddingVertical: 7, borderRadius: 13, alignItems: 'center' },
  tabOn: { backgroundColor: 'rgba(124,107,255,0.28)' },
  tabText: { color: C.muted, fontSize: 12.5, fontWeight: '600' },
  tabTextOn: { color: '#fff' },
  newChatBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder, alignItems: 'center', justifyContent: 'center', marginLeft: 10 },

  // Boş ekran
  empty: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 16 },
  greetCard: { backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder, borderRadius: 22, padding: 18 },
  hello: { color: '#fff', fontSize: 24, fontWeight: '800', lineHeight: 31 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 },
  sugg: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: C.glassBorder, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, marginRight: 8, marginBottom: 8 },
  suggText: { color: C.text, fontSize: 13.5, fontWeight: '500', marginLeft: 6 },
  hint: { color: C.muted, fontSize: 12.5, textAlign: 'center', marginTop: 18, lineHeight: 19 },

  // Mesajlar
  row: { marginVertical: 6, flexDirection: 'row' },
  rowUser: { justifyContent: 'flex-end' },
  bUser: { backgroundColor: 'rgba(124,107,255,0.22)', borderWidth: 1, borderColor: 'rgba(124,107,255,0.35)', borderRadius: 20, borderTopRightRadius: 6, paddingHorizontal: 15, paddingVertical: 10, maxWidth: '85%' },
  userText: { color: C.text, fontSize: 15.5, lineHeight: 22 },
  img: { width: 200, height: 200, borderRadius: 14, marginBottom: 8 },
  rowAi: { marginVertical: 8 },
  aiCard: { backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder, borderRadius: 20, padding: 14 },
  aiHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  aiLogo: { width: 26, height: 26, borderRadius: 8, backgroundColor: 'rgba(52,214,192,0.12)', alignItems: 'center', justifyContent: 'center' },
  aiName: { color: '#fff', fontSize: 14, fontWeight: '700', marginLeft: 8, flex: 1 },
  speakBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  aiText: { color: C.text, fontSize: 15.5, lineHeight: 24 },

  preview: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingBottom: 6 },
  thumb: { width: 54, height: 54, borderRadius: 12, marginRight: 12 },

  // Mesaj sahəsi
  composerArea: { paddingHorizontal: 12, paddingBottom: 8, paddingTop: 4 },
  composer: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1.2, borderColor: 'rgba(52,214,192,0.45)', borderRadius: 24, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8 },
  input: { color: C.text, fontSize: 16, maxHeight: 120, paddingVertical: 8 },
  toolRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  toolBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.cyan, alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' },
  footer: { color: C.muted, fontSize: 11, textAlign: 'center', marginTop: 8 },

  // Yan menyu (söhbət tarixçəsi)
  drawer: { position: 'absolute', left: 0, top: 0, bottom: 0, width: DRAWER_W, backgroundColor: '#0D1424', borderRightWidth: 1, borderRightColor: C.glassBorder, paddingTop: 28, paddingHorizontal: 14, paddingBottom: 16 },
  drawerTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 14 },
  newBtn: { backgroundColor: C.cyan, borderRadius: 16, paddingVertical: 13, alignItems: 'center', marginBottom: 16 },
  newBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  drawerLabel: { color: C.muted, fontSize: 12, marginBottom: 8, fontWeight: '600' },
  drawerEmpty: { color: C.muted, fontSize: 13, paddingVertical: 8 },
  chatItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 12, borderRadius: 14 },
  chatItemOn: { backgroundColor: 'rgba(124,107,255,0.2)' },
  chatTitle: { color: C.text, fontSize: 14.5 },
  delBtn: { padding: 6 },
  delText: { color: C.muted, fontSize: 14 },
  settingsBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.line, marginTop: 8 },
  settingsBtnText: { color: C.text, fontSize: 15, fontWeight: '600', marginLeft: 10 },

  // Ayarlar pəncərəsi
  sheetWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#0E1626', borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderColor: C.glassBorder, padding: 18, paddingBottom: 28, maxHeight: '85%' },
  sheetTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 6 },
  sheetLabel: { color: C.muted, fontSize: 12.5, fontWeight: '600', marginTop: 14, marginBottom: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder, borderRadius: 16, paddingVertical: 9, paddingHorizontal: 14, marginRight: 8, marginBottom: 8 },
  chipOn: { backgroundColor: 'rgba(124,107,255,0.28)', borderColor: 'rgba(124,107,255,0.6)' },
  chipText: { color: C.text, fontSize: 13.5 },
  dangerChip: { borderColor: 'rgba(255,90,90,0.4)' },
});
    
