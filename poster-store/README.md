# OwnV!be online store (demo)

Customer shop and store admin. Independent of `../poster-dashboard`. No backend: data is kept in this browser's `localStorage`, and payments are simulated.

```bash
npm install
npm run dev     # http://localhost:5174
npm test        # pricing and discount rules
npm run preview:client   # writes client-preview.html, the whole shop in one file
```

| | Address | Demo login |
|---|---|---|
| Shop | `/index.html` | `priya@example.com` / `demo1234` |
| Store admin | `/admin.html` | `admin@ownvibe.demo` / `admin123` |

- Open the shop and the admin in two tabs of the same browser: order status, offers and products update live.
- Data does not travel between browsers or devices.
- **Admin > Reset demo** restores the starting data.
- Not for production as is: a real launch needs server-side accounts, prices, stock and a payment gateway.
