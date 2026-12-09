  const empty = messages.length === 0;

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar backgroundColor={C.bg} barStyle="light-content" />
      <View style={s.card}>
        <Aurora />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Başlıq */}
          <View style={s.header}>
            <TouchableOpacity style={s.orbBtn} onPress={openDrawer}>
              <VoiceOrb size={36} active={busy} />
            </TouchableOpacity>
            <View style={s.tabs}>
              {TABS.map((t, i) => (
                <TouchableOpacity key={t.name} style={[s.tab, tab === i && s.tabOn]} onPress={() => setTab(i)}>
                  <Text style={[s.tabText, tab === i && s.tabTextOn]}>{t.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={s.hBtn} onPress={() => setSpeak((v) => !v)}>
              <Text style={s.hIcon}>{speak ? '🔊' : '🔇'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.hBtn} onPress={newChat}>
              <Text style={s.hIcon}>↻</Text>
            </TouchableOpacity>
          </View>

          {/* Əsas hissə */}
          {empty ? (
            <ScrollView contentContainerStyle={s.empty} keyboardShouldPersistTaps="handled">
              <FadeIn style={{ alignItems: 'center', width: '100%' }}>
                <View style={s.badge}>
                  <Text style={s.badgeText}>✦ Səlis Azərbaycan dili · Aze AI</Text>
                </View>
                <Text style={s.hello}>Salam, bu gün nəyi kəşf edək?</Text>
                <Text style={s.helloSub}>İstənilən sualı yaz, şəkil göndər və ya kod istə.</Text>
              </FadeIn>
              <FadeIn delay={250} style={s.chips}>
                {SUGG.map(([label, text]) => (
                  <TouchableOpacity
                    key={label}
                    style={s.sugg}
                    onPress={() => {
                      setInput(text);
                      inputRef.current?.focus();
                    }}
                  >
                    <Text style={s.suggText}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </FadeIn>
            </ScrollView>
          ) : (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(i) => i.id}
              contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 8 }}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const user = item.role === 'user';
                if (user) {
                  return (
                    <Pop style={[s.row, s.rowUser]}>
                      <View style={s.bUser}>
                        {item.image ? <Image source={{ uri: item.image }} style={s.img} /> : null}
                        <Text style={s.userText}>{item.text}</Text>
                      </View>
                    </Pop>
                  );
                }
                return (
                  <View style={s.rowAi}>
                    <Text style={s.aiText} selectable>{item.text}</Text>
                  </View>
                );
              }}
              ListFooterComponent={
                busy ? (
                  <View style={{ alignItems: 'flex-start' }}>
                    <VoiceOrb size={30} active />
                  </View>
                ) : null
              }
            />
          )}

          {photo && (
            <View style={s.preview}>
              <Image source={{ uri: photo }} style={s.thumb} />
              <TouchableOpacity onPress={() => setPhoto(null)}>
                <Text style={s.muted}>✕ Şəkli sil</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Mesaj sahəsi */}
          <View style={s.composerArea}>
            <TouchableOpacity onPress={() => setSizeIdx((sizeIdx + 1) % SIZES.length)}>
              <Text style={s.size}>
                Foto ölçüsü: {SIZES[sizeIdx]} ({SIZE_NAMES[SIZES[sizeIdx]]})
              </Text>
            </TouchableOpacity>
            {plusMenu && (
              <View style={s.plusMenu}>
                <TouchableOpacity style={s.plusItem} onPress={() => pickPhoto(true)}>
                  <Text style={s.plusItemText}>📷  Şəkil çək</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.plusItem} onPress={() => pickPhoto(false)}>
                  <Text style={s.plusItemText}>🖼  Qalereyadan seç</Text>
                </TouchableOpacity>
              </View>
            )}
            <View style={s.composer}>
              <TouchableOpacity style={s.plusBtn} onPress={() => setPlusMenu((v) => !v)}>
                <Text style={[s.plusIcon, plusMenu && { transform: [{ rotate: '45deg' }] }]}>+</Text>
              </TouchableOpacity>
              <TextInput
                ref={inputRef}
                value={input}
                onChangeText={setInput}
                placeholder="Aze AI-ya bir sual yaz..."
                placeholderTextColor={C.muted}
                style={s.input}
                multiline
                editable={!busy}
              />
              <TouchableOpacity style={s.iconBtn} onPress={onMic}>
                <Text style={s.micIcon}>🎤</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.send, (busy || (!input.trim() && !photo)) && { opacity: 0.4 }]}
                onPress={send}
                disabled={busy || (!input.trim() && !photo)}
              >
                <Text style={s.sendIcon}>↑</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.footer}>Aze AI cavabları səhv edə bilər · Vacib məlumatları yoxla</Text>
          </View>
        </KeyboardAvoidingView>
      </View>
                  
