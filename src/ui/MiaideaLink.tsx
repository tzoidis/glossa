// The way back to miaidea.gr, where all the games are. Only on the start screen, never
// during a round, in the same corner in every game. A plain link, not a network call:
// nothing loads until someone taps it. From the installed app it opens in the browser.

import { t } from '../i18n.ts';
import { LampIcon } from './Icons.tsx';

export function MiaideaLink() {
  return (
    <a className="miaidea-link" href={__MIAIDEA_URL__} aria-label={t('nav.miaidea')}>
      <LampIcon />
    </a>
  );
}
