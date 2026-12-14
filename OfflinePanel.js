// OfflinePanel.js — offline xəritələr paneli (rayon siyahısı, yüklə, sil)
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { REGIONS, fmtBytes } from './offlineData';
import { s } from './mapScreenStyles';

export default function OfflinePanel({
  packs,
  selected,
  setSelected,
  freeBytes,
  busy,
  readyCount,
  selCount,
  winH,
  goToRegion,
  deleteOne,
  deleteAll,
  downloadSelected,
}) {
  return (
        <View style={s.panel}>
          <View style={s.panelHead}>
            <Text style={s.panelTitle}>Offline xəritələr</Text>
            <Text style={s.panelFree}>
              Boş yer: {freeBytes != null ? fmtBytes(freeBytes) : '—'}
            </Text>
          </View>
          <Text style={s.hint}>
            İstədiyin rayonlara toxun, sonra “Yüklə”. Wi-Fi ilə yüklə. Silmək üçün sağdakı zibil qutusuna toxun.
          </Text>

          <ScrollView style={{ maxHeight: Math.max(220, winH * 0.45) }}>
            {REGIONS.map((r) => {
              const p = packs[r.id];
              const state = p ? p.state : 'none';
              const isSel = !!selected[r.id];
              return (
                <TouchableOpacity
                  key={r.id}
                  style={s.row}
                  activeOpacity={0.7}
                  onPress={() => {
                    if (state === 'ready') goToRegion(r);
                    else if (state !== 'downloading')
                      setSelected((prev) => ({ ...prev, [r.id]: !prev[r.id] }));
                  }}
                >
                  <View style={[s.check, isSel && s.checkOn, state === 'ready' && s.checkReady]}>
                    {state === 'ready' || isSel ? <Ionicons name="checkmark" size={15} color="#fff" /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rName}>{r.name}</Text>
                    <Text style={s.rSub}>
                      {state === 'ready'
                        ? `Hazırdır · ${fmtBytes(p.bytes)}`
                        : state === 'downloading'
                        ? `Yüklənir… ${Math.round(p.pct)}% · ${fmtBytes(p.bytes)}`
                        : state === 'partial'
                        ? `Yarımçıq (${Math.round(p.pct)}%) · yenidən yüklə`
                        : state === 'error'
                        ? 'Xəta — internetə baxıb yenidən yüklə'
                        : `~${r.mb} MB (təxmini)`}
                    </Text>
                    {state === 'downloading' ? (
                      <View style={s.barBg}>
                        <View style={[s.barFill, { width: `${Math.min(100, p.pct)}%` }]} />
                      </View>
                    ) : null}
                  </View>
                  {state === 'downloading' ? (
                    <ActivityIndicator color="#2ee6a6" />
                  ) : state !== 'none' && state !== 'error' ? (
                    <TouchableOpacity onPress={() => deleteOne(r)} hitSlop={10}>
                      <Ionicons name="trash-outline" size={21} color="#94a3b8" style={{ paddingHorizontal: 6 }} />
                    </TouchableOpacity>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={s.footer}>
            <TouchableOpacity
              style={[s.dlBtn, (busy || !selCount) && { opacity: 0.5 }]}
              disabled={busy || !selCount}
              onPress={downloadSelected}
            >
              <Text style={s.dlTxt}>
                {busy ? 'Yüklənir…' : selCount ? `Yüklə (${selCount})` : 'Yüklə'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.delBtn} onPress={deleteAll} disabled={!readyCount && !busy}>
              <Text style={s.delTxt}>Hamısını sil</Text>
            </TouchableOpacity>
          </View>
        </View>
      
  );
  }

                    
