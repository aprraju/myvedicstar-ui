import { Link } from 'react-router';

import { useTranslation } from '../../shared/i18n/I18nProvider';
import { cityPath } from '../../shared/routing/served-routes';
import { HOME_CITIES, type HomeCity } from './cities';
import styles from './CityPage.module.css';
import HomePanchang from './HomePanchang';

/** Today's Panchang of one city, open to everyone. The deployment writes the same values into the page's HTML. */
export function CityPage({ id }: Readonly<{ id: HomeCity['id'] }>) {
  const { t } = useTranslation();
  const city = HOME_CITIES.find((item) => item.id === id) as HomeCity;
  return (
    <article className={styles.page} aria-labelledby="city-title">
      <h1 id="city-title" className="page-title">
        {t('pages.city.heading', { city: city.name })}
      </h1>
      <p>{t('pages.city.intro', { city: city.name })}</p>
      <HomePanchang fixedCity={city} />
      <nav aria-labelledby="other-cities">
        <h2 id="other-cities" className={styles.heading}>
          {t('pages.city.others')}
        </h2>
        <ul className={styles.cities}>
          {HOME_CITIES.filter((item) => item !== city).map((item) => (
            <li key={item.id}>
              <Link to={cityPath(item.id)}>{item.name}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <p>
        <Link to="/learn">{t('footer.links.learn')}</Link>
      </p>
    </article>
  );
}
