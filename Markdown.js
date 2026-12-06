import React from 'react';
import { View, Text } from 'react-native';
import { s } from './styles';

function inline(line) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.length > 4 && p.startsWith('**') && p.endsWith('**')) {
      return <Text key={i} style={s.bold}>{p.slice(2, -2)}</Text>;
    }
    if (p.length > 2 && p.startsWith('`') && p.endsWith('`')) {
      return <Text key={i} style={s.inlineCode}>{p.slice(1, -1)}</Text>;
    }
    return p;
  });
}

export default function Markdown({ text }) {
  const blocks = text.split('```');
  return (
    <View>
      {blocks.map((b, bi) => {
        if (bi % 2 === 1) {
          const code = b.replace(/^[^\n]*\n/, '').replace(/\n$/, '');
          return (
            <View key={bi} style={s.codeBox}>
              <Text selectable style={s.codeText}>{code}</Text>
            </View>
          );
        }
        return b.split('\n').map((ln, li) => {
          const key = bi + '-' + li;
          const t = ln.trimEnd();
          if (!t.trim()) return <View key={key} style={{ height: 6 }} />;
          const h = t.match(/^(#{1,3})\s+(.*)/);
          if (h) {
            return <Text key={key} style={s.h}>{inline(h[2])}</Text>;
          }
          const bl = t.match(/^\s*([-*•]|\d+\.)\s+(.*)/);
          if (bl) {
            const dot = /\d/.test(bl[1]) ? bl[1] : '•';
            return (
              <View key={key} style={s.bulletRow}>
                <Text style={s.bulletDot}>{dot}</Text>
                <Text selectable style={[s.botText, { flex: 1 }]}>{inline(bl[2])}</Text>
              </View>
            );
          }
          return <Text key={key} selectable style={s.botText}>{inline(t)}</Text>;
        });
      })}
    </View>
  );
                                                        }
