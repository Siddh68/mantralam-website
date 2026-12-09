// Material Studio rooms: the manufacturers' own renders of one room in different finishes.
// Sets were found by matching room layout across Drive images (scripts: see final report) and
// checked by eye. Codes come from the Drive file names; images are delivered from Drive.
export interface StudioFinish { id: string; code: string; collection: string }
export interface StudioRoom { slug: string; name: string; ratio: string; finishes: StudioFinish[] }

export const STUDIO_ROOMS: StudioRoom[] = [
  { slug: 'lounge', ratio: '5 / 4', name: 'Lounge', finishes: [
    { id: '1w7KIZXfN3GempYEMtWT2z7SND_G8Z-tF', code: 'MN-72', collection: 'carbon-charcoal' },
    { id: '15h9y2cOKJWGwjMwM4y8isgcXHWVKQP68', code: 'MN-9554', collection: 'pallete-pasteluxe' },
    { id: '1PAxQpHzL_fiP28hHZnh834w0vm5vsl9i', code: 'MN-9181', collection: 'prive-xl' },
    { id: '1bzbmbj8L7hU-ByZOPxQQD-aMZCm7bmwI', code: 'MN-8627', collection: 'tuscany-6' },
    { id: '1soseCga_0NKVJWLjWTMn4U_03efhb30z', code: 'MN-9563', collection: 'walluxe' },
    { id: '1GYoRhrVOYN4uTdeoz5HRSRhOZz8Ny3G-', code: 'MN-9573', collection: 'walluxe' },
  ] },
  { slug: 'dining', ratio: '3 / 2', name: 'Dining', finishes: [
    { id: '1nbKYAR8UHtlzCg06hYe6bO9DiBvZdr30', code: 'MN-8626', collection: 'tuscany-6' },
    { id: '1OM2pr24k-rFe3wCVLW69TNqyBRnYbg0s', code: 'MN-8633', collection: 'tuscany-6' },
    { id: '1BHB4zwq3Zlkv4NxtOuEfhO5AJXfk2NO_', code: 'MN-9565', collection: 'walluxe' },
    { id: '1L2fFuRXxXsBDZ1WsqHpzS0GghV59ceBC', code: 'MN-9571', collection: 'walluxe' },
    { id: '1ZiULu8fubtQnTu6IMi2IpEKmoOfFOCwz', code: 'MN-9576', collection: 'walluxe' },
    { id: '1f3IJHGg3-4WYYv4EvFb_f76Lc6KJzVam', code: 'MN-9589', collection: 'walluxe' },
  ] },
  { slug: 'living', ratio: '4096 / 2160', name: 'Living room', finishes: [
    { id: '19BHmw8_0DERXww6Jm3zt6xUeZ53dzC8m', code: 'MN-73', collection: 'carbon-charcoal' },
    { id: '1G8J0_rEmyNycoO9OalKnnZmj5c0-Ak1A', code: 'MN-8629', collection: 'tuscany-6' },
    { id: '1QKDdUctiAaDg89j4KY-ISTB3kSkFicp6', code: 'MN-9569', collection: 'walluxe' },
    { id: '1GgoljM8CW2Wkbg4eTwdZnQ_Z4jfgFRBE', code: 'MN-9580', collection: 'walluxe' },
    { id: '1Mq5FOuuzfxrHhftIZAlDOa3dIpOv-o5-', code: 'MN-9592', collection: 'walluxe' },
  ] },
  { slug: 'bedroom', ratio: '3 / 2', name: 'Bedroom', finishes: [
    { id: '1fDaOtF8TMmgBrn_oIF27VdscxV1hJRkD', code: 'MN-8594', collection: 'luxxouvers' },
    { id: '1A69Rzc7sADbU1C1KLhvC4mVrVYABXC4G', code: 'MN-162', collection: 'luxxouvers' },
    { id: '1GD4alSlwqZHBj1t7RezXFg_nctrHtdMI', code: 'MN-9108', collection: 'prive-xl' },
    { id: '14Kki4XfyYHYbmEA_9qENus3ncLpGlO_h', code: 'MN-8604', collection: 'tuscany-6' },
  ] },
  { slug: 'family', ratio: '3 / 2', name: 'Family room', finishes: [
    { id: '1zWg6Z8-6LVuEvg03ANwy1Px3EULYdI7H', code: 'MN-9552', collection: 'pallete-pasteluxe' },
    { id: '1to7pFJI0JTd4HamlpKbaj4oLiNMrO4hk', code: 'MN-9183', collection: 'prive-xl' },
    { id: '12xG74xr1ShJoSQM-1fo8RV4oQr2mu-qR', code: 'MN-8631', collection: 'tuscany-6' },
    { id: '1660VD6wZz51jn2voYrNp_yPStzL8jTPc', code: 'MN-9593', collection: 'walluxe' },
    { id: '1FuYM1YycuCH2kz0FH7Cycmk1Njj8Gmh6', code: 'MN-226', collection: 'stone-crest' },
  ] },
  { slug: 'evening', ratio: '3 / 2', name: 'Evening lounge', finishes: [
    { id: '1Z_Srz5UZMIx03XRHz1FUk8nMXDa55JYl', code: 'MN-68', collection: 'carbon-charcoal' },
    { id: '18TmQwOn4PFdfwGW41TgYs7OKFewhbcXR', code: 'MN-9184', collection: 'prive-xl' },
    { id: '1F_S604DYCiLMEL8TkogL4dekJUlaMyAa', code: 'MN-8632', collection: 'tuscany-6' },
    { id: '1rE92VcgRMYcukraEYVoR9NjBHxGzfvt0', code: 'MN-9597', collection: 'walluxe' },
    { id: '1oOGFSHI56JdcXgosyCKgsQtFEU3cmSQY', code: 'MN-222', collection: 'stone-crest' },
  ] },
];
