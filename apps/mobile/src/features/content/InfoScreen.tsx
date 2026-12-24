import { Stack, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';

import { AppText, Card, Notice, Screen } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';
import { weight } from '../../shared/theme';
import documents from './documents.json';

type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] };

/** The site's information and legal pages, and Help: the same text as web, readable offline and signed out. */
export function InfoScreen() {
  const { t } = useTranslation();
  const { page } = useLocalSearchParams<{ page: string }>();
  if (page === 'help') return <Help />;
  if (!page || !Object.hasOwn(documents, page)) {
    return (
      <Screen>
        <Notice>{t('pages.notFound.body')}</Notice>
      </Screen>
    );
  }
  const blocks = documents[page as keyof typeof documents] as Block[];
  const title = blocks.find((block) => block.type === 'heading' && block.level === 1);
  return (
    <Screen>
      <Stack.Screen options={{ title: title?.type === 'heading' ? title.text : '' }} />
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </Screen>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'heading':
      return (
        <AppText variant={block.level === 1 ? 'title' : 'heading'} accessibilityRole="header">
          {inline(block.text)}
        </AppText>
      );
    case 'paragraph':
      return <AppText>{inline(block.text)}</AppText>;
    case 'list':
      return block.items.map((item) => (
        <AppText key={item}>
          {'•  '}
          {inline(item)}
        </AppText>
      ));
  }
}

/** `**bold**` and `*italic*`, the only inline marks the pages use. */
function inline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((part, index) =>
    part.startsWith('**') ? (
      <AppText key={index} style={{ fontWeight: weight(700) }}>
        {part.slice(2, -2)}
      </AppText>
    ) : part.length > 2 && part.startsWith('*') ? (
      <AppText key={index} style={{ fontStyle: 'italic' }}>
        {part.slice(1, -1)}
      </AppText>
    ) : (
      part
    ),
  );
}

function Help() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Stack.Screen options={{ title: t('pages.help.title') }} />
      <AppText variant="title" accessibilityRole="header">
        {t('pages.help.title')}
      </AppText>
      {(['location', 'tradition', 'times', 'caution'] as const).map((topic) => (
        <Card key={topic}>
          <AppText variant="heading" accessibilityRole="header">
            {t(`pages.help.${topic}Q`)}
          </AppText>
          <AppText>{t(`pages.help.${topic}A`)}</AppText>
        </Card>
      ))}
    </Screen>
  );
}
