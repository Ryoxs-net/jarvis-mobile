# Aze AI — GitHub başlanğıc faylları

## Fayllar
- `App.js`: Aze AI interfeysi, onboarding, söhbət ekranı, səsli giriş/çıxış, rejimlər və lokal tarixçə.
- `package.json`: əlavə paketlərin siyahısı.

## Quraşdırma
Layihənin Expo SDK versiyası ilə uyğunluğunu yoxladıqdan sonra terminalda:
```bash
npx expo install @react-native-async-storage/async-storage expo-speech
npx expo install expo-speech-recognition
```

`expo-speech-recognition` native modul olduğundan yeni native build lazımdır. Sadəcə Expo Go ilə hər versiyada işləməyə bilər.

## AI server
`App.js` içində `AI_SERVER_URL` sətrinə öz HTTPS serverinin ünvanını yaz. Server `/chat` endpoint-i qəbul etməli və `{ "answer": "..." }` qaytarmalıdır. API açarını `App.js`-ə yazma; onu serverdə gizli environment variable kimi saxla.

## Vacib
ZIP faylındakı APK-dan mənbə kodu bərpa olunmur. Bu App.js-i mənbə kodlu Expo layihənin `App.js` faylına köçür. Mövcud `package.json`, `app.json` və GitHub Actions fayllarını yoxlamadan kor-koranə əvəz etmə.
