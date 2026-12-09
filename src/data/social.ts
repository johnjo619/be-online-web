export interface SocialLink {
  label: string;
  href: string;
  network: 'facebook' | 'instagram' | 'youtube' | 'tiktok';
}

/*
 * Redes oficiales de Be Online. Los botones del pie salen SOLO de las que tengan una URL real (https://…):
 * una red sin URL no se pinta, para no dejar un botón que no lleva a ningún lado. Para encender una, pon aquí
 * la dirección de su perfil (pedido de Be Online, 9-dic-2026: «añadir botones de redes a la página»).
 */
export const socialLinks: SocialLink[] = [
  // Las pasó el dueño el 9-dic-2026. Facebook: el enlace de compartir (facebook.com/share/1GFD2TJRzr) resuelve a este
  // perfil («Be Online | Mexico City»); se guarda el destino sin parámetros de rastreo.
  { label: 'Facebook',  network: 'facebook',  href: 'https://www.facebook.com/profile.php?id=100091762556683' },
  { label: 'Instagram', network: 'instagram', href: 'https://www.instagram.com/beonline.mx/' },
  { label: 'TikTok',    network: 'tiktok',    href: '' },
  { label: 'YouTube',   network: 'youtube',   href: '' },
];

/** Las redes que sí se pintan: las que tienen una URL https. */
export const redesPublicadas = (links: SocialLink[] = socialLinks): SocialLink[] =>
  links.filter((r) => /^https:\/\/\S+$/.test(r.href.trim()));

export const friendPandaText = '¿Quieres un amigo panda?';
