// Review this file before a public deployment. Blank URLs are intentional.
// Only set service.enabled to true after the target app and launch area are verified.
export const config = {
  siteUrl: 'https://www.2zero9.com.au',   // canonical address; the bare 2zero9.com.au redirects here
  company: 'Techway Pty Ltd',
  supportEmail: 'support@2zero9.com.au',
  customerWeb: 'https://customer.2zero9.com.au/',
  driverWeb: 'https://fooddriver.2zero9.com.au/',
  // Set to confirmed public, app-specific URLs (existing Kiro policy pages).
  // One published policy covers the customer, driver and restaurant apps (it has a section for each).
  privacyUrl: 'https://food.2zero9.com.au/privacy-policy/',
  // Customers can delete their account inside the app and on this page; drivers close theirs by email, explained on their page.
  accountDeletionUrl: 'https://food.2zero9.com.au/delete-account/',
  driverAccountDeletionUrl: 'https://fooddriver.2zero9.com.au/delete-account/',
  // Terms and refund/cancellation pages do not exist yet. While blank, the site simply leaves those links out. Set them to real, approved public URLs to show them.
  termsUrl: '',
  refundUrl: '',
  supportPhone: '',
  supportAddress: '',
  // Do not populate with guessed store URLs. These are optional until approved.
  storeLinks: {
    customerApple: '',
    customerGoogle: '',
    driverApple: '',
    driverGoogle: ''
  },
  services: [
    {
      id: 'food', title: 'Food delivery', action: 'Order food', image: 'food.webp',
      alt: 'A freshly prepared takeaway meal', colour: 'peach', enabled: true,
      href: 'https://food.2zero9.com.au/', status: 'Web app · Perth pilot',
      intro: 'Discover local restaurants, browse their menus and order a meal for delivery through the 2zero9 customer platform.',
      detail: 'Restaurant selection and service availability depend on your delivery address.',
      steps: ['Enter your delivery address.', 'Browse participating restaurants and choose your meal.', 'Review your order and follow updates in the customer app.'],
      audience: 'For customers and local restaurants.'
    },
    {
      id: 'rides', title: 'Rides', action: 'Book a ride', image: 'ride.webp',
      alt: 'A modern passenger car', colour: 'blue', enabled: false, href: '',
      status: 'Coming soon · Perth planned',
      intro: 'A new way to connect passengers with local drivers for everyday journeys.',
      detail: 'Passenger services are planned for Perth. Bookings will open after the service and all required approvals are ready.',
      steps: ['Choose your pickup and destination.', 'Review the trip details.', 'Connect with a driver when the service launches.'],
      audience: 'For passengers and rideshare drivers.'
    },
    {
      id: 'parcels', title: 'Parcel delivery', action: 'Send a parcel', image: 'parcel.webp',
      alt: 'A cardboard parcel ready for delivery', colour: 'sand', enabled: false, href: '',
      status: 'Coming soon · Perth planned',
      intro: 'Connect with local drivers to arrange convenient point-to-point parcel deliveries.',
      detail: 'Parcel service availability, item restrictions and pricing will be confirmed before bookings open.',
      steps: ['Provide pickup and drop-off details.', 'Describe the item and review the delivery conditions.', 'Arrange collection when the service launches.'],
      audience: 'For individuals and businesses sending parcels.'
    },
    {
      id: 'trucks', title: 'Truck & freight', action: 'Book a truck', image: 'truck.webp',
      alt: 'A freight truck', colour: 'mint', enabled: false, href: '',
      status: 'Coming soon · Australia planned',
      intro: 'Connect freight customers with truck owners and transport operators for regional and interstate jobs.',
      detail: 'Our planned freight marketplace aims to help operators find suitable loads and customers request quotes across Australia.',
      steps: ['Describe the freight, route and preferred date.', 'Receive quotes from available operators when the service opens.', 'Agree to the transport arrangements before confirming.'],
      audience: 'For freight customers and transport businesses.'
    }
  ]
};
