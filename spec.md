# 🛒 Backend Ecommerce con Node.js (Arquitectura MVC)

> Actualización de alcance: la base de datos objetivo para este proyecto debe ser **MySQL** porque es la infraestructura disponible. Las referencias a **MongoDB/Mongoose** en este borrador pertenecen a la versión original del spec y deben tomarse como guía estructural, no como decisión tecnológica vigente.

> Decisión de producto: el **registro de usuarios no es público**. La creación de usuarios debe resolverse por procesos internos (backoffice, seed, administración o carga manual), no mediante un endpoint abierto de `auth`.

> Estado actual del repositorio: ya existe un backend base con **Express + MySQL (`mysql2`)**, autenticación por JWT, recuperación de contraseña, un CRUD interno inicial de usuarios y un esquema de permisos simple basado solo en códigos de permiso.

> Decisión de permisos: el acceso se define con permisos planos como `USERS`, `ORDERS` o `PRODUCTS`. Esos códigos se entregan directamente al frontend para habilitar módulos, sin capa de roles.

> Requisito de catálogo: los productos deben soportar **múltiples categorías** y **múltiples tags**. Eso implica relaciones muchos-a-muchos, no un solo campo de categoría dentro del producto.

> Requisito adicional de catálogo comercial: un producto puede pertenecer **directamente** a uno o más **catálogos**. No hace falta una relación catálogo-específica por producto-categoría.

> Requisito fiscal: cada producto puede tener o no IVA. Debe guardar si aplica el impuesto y su porcentaje, con **19% por defecto**. Las órdenes deben persistir **subtotal**, **IVA total** y **total**.

> Requisito logístico: debe existir un modelo interno de **shipping**. Una orden puede referenciar un método de envío y decidir si ese valor **se suma o no** al total final.

> Requisito de trazabilidad: debe existir una tabla de **histórico de precios** para guardar cambios de `price`, `hasVat` y `vatRate` por producto.

## 🎯 Objetivo
Construir un backend funcional para un ecommerce sencillo usando arquitectura MVC, priorizando rapidez de desarrollo sin perder buenas prácticas.

---

## 🧱 Stack Tecnológico

- Node.js
- Express.js
- MySQL
- JWT (autenticación)
- bcryptjs (hash de contraseñas)

---

## 📁 Estructura del Proyecto

```
src/
├── models/
├── controllers/
├── routes/
├── services/
├── middlewares/
├── config/
└── app.js
```

---

## ⚙️ Inicialización

```bash
npm init -y
npm install express dotenv jsonwebtoken bcryptjs cors
```

Al scaffold inicial hay que sumarle la librería de acceso a MySQL que se elija para la implementación (`mysql2`, ORM, o query builder), pero esa decisión todavía no está fijada en el repositorio.

---

## 🚀 Configuración básica

### app.js

```js
const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/products', require('./routes/product.routes'));
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/orders', require('./routes/order.routes'));

module.exports = app;
```

---

## 🗄️ Modelos

### Product.js

```js
const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  name: String,
  price: Number,
  hasVat: Boolean,
  vatRate: Number,
  stock: Number,
  description: String,
  image: String,
  categories: [String],
  tags: [String],
  catalogs: [String]
}, { timestamps: true });

module.exports = mongoose.model('Product', schema);
```

---

### User.js

```js
const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  email: String,
  password: String,
  permissions: [String]
});

module.exports = mongoose.model('User', schema);
```

---

### Order.js

```js
const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  userId: String,
  shippingMethodId: String,
  shippingPrice: Number,
  includeShippingPrice: Boolean,
  products: [
    {
      productId: String,
      quantity: Number
    }
  ],
  subtotal: Number,
  taxTotal: Number,
  total: Number,
  status: { type: String, default: 'pending' }
}, { timestamps: true });

module.exports = mongoose.model('Order', schema);
```

---

## 🧠 Services (Lógica de negocio)

### product.service.js

```js
const Product = require('../models/Product');

exports.createProduct = async (data) => {
  if (data.price <= 0) throw new Error('Invalid price');

  // validar categorías, tags y catálogos directos
  return await Product.create(data);
};

exports.updateProduct = async (productId, data) => {
  // actualizar datos base y reemplazar asignaciones en tablas puente
};

exports.getProducts = async () => {
  return await Product.find();
};

// filtros sugeridos:
// q, minPrice, maxPrice, inStock, categoryIds, tagIds, catalogIds
// paginación/orden sugeridos:
// page, pageSize, sortBy, sortOrder
// fiscalidad:
// hasVat, vatRate
// histórico:
// registrar snapshot al crear y al cambiar precio/IVA
```

---

### auth.service.js

```js
const jwt = require('jsonwebtoken');

exports.login = async ({ email, password }) => {
  const user = await User.findOne({ email });

  if (!user) throw new Error('User not found');

  const valid = await bcrypt.compare(password, user.password);

  if (!valid) throw new Error('Invalid password');

  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);

  return { token };
};

exports.requestPasswordReset = async ({ email }) => {
  // generar token de reseteo y persistirlo con expiración
};

exports.resetPassword = async ({ token, newPassword }) => {
  // validar token, hashear nueva contraseña y limpiar token
};
```

---

### order.service.js

```js
const Order = require('../models/Order');
const Product = require('../models/Product');

exports.createOrder = async (userId, items) => {
  let subtotal = 0;
  let taxTotal = 0;

  for (const item of items) {
    const product = await Product.findById(item.productId);

    if (!product) throw new Error('Product not found');

    if (product.stock < item.quantity) {
      throw new Error('Not enough stock');
    }

    const lineSubtotal = product.price * item.quantity;
    const lineTaxTotal = product.hasVat ? lineSubtotal * (product.vatRate / 100) : 0;

    subtotal += lineSubtotal;
    taxTotal += lineTaxTotal;

    product.stock -= item.quantity;
    await product.save();
  }

  return await Order.create({
    userId,
    products: items,
    subtotal,
    taxTotal,
    total: subtotal + taxTotal,
  });
};
```

### shipping-method.service.js

```js
// CRUD interno de métodos de envío
// un método puede tener precio base o dejarlo nulo
```

---

## 🎮 Controllers

### product.controller.js

```js
const service = require('../services/product.service');

exports.create = async (req, res) => {
  try {
    const data = await service.createProduct(req.body);
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.getAll = async (req, res) => {
  const data = await service.getProducts();
  res.json(data);
};
```

---

### auth.controller.js

```js
const service = require('../services/auth.service');

exports.login = async (req, res) => {
  try {
    const data = await service.login(req.body);
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const data = await service.requestPasswordReset(req.body);
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const data = await service.resetPassword(req.body);
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};
```

---

### order.controller.js

```js
const service = require('../services/order.service');

exports.create = async (req, res) => {
  try {
    const order = await service.createOrder(req.user.id, req.body.products);
    res.json(order);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};
```

---

## 🌐 Routes

### product.routes.js

```js
const router = require('express').Router();
const controller = require('../controllers/product.controller');

router.get('/', controller.getAll);
router.post('/', controller.create);

module.exports = router;
```

---

### auth.routes.js

```js
const router = require('express').Router();
const controller = require('../controllers/auth.controller');

router.post('/login', controller.login);
router.post('/forgot-password', controller.forgotPassword);
router.post('/reset-password', controller.resetPassword);

module.exports = router;
```

---

### order.routes.js

```js
const router = require('express').Router();
const controller = require('../controllers/order.controller');
const auth = require('../middlewares/auth');

router.post('/', auth, controller.create);

module.exports = router;
```

---

## 🔐 Middleware Auth

```js
const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  const token = req.headers.authorization;

  if (!token) return res.sendStatus(401);

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    res.sendStatus(403);
  }
};
```

---

## 🧪 Checklist de funcionalidades

- [x] Alta interna de usuarios
- [x] Login con JWT
- [x] Recuperación de contraseña
- [x] Sistema inicial de permisos simples por código
- [ ] CRUD de productos
- [ ] Gestión de categorías y tags para productos
- [ ] Asignación directa de productos a catálogos
- [x] CRUD de categorías
- [x] CRUD de catálogos
- [x] CRUD de productos
- [x] Filtros de productos
- [x] Paginación y ordenamiento en listados internos
- [x] Alta/baja de tags
- [x] IVA configurable por producto
- [x] Crear orden
- [x] Validación de stock
- [x] Modelo y CRUD interno de shipping
- [x] Shipping opcional en el total de la orden
- [x] Histórico de precios por producto
- [ ] Middleware de autenticación

---

## 🚀 Siguientes mejoras

- Integrar pagos (Stripe)
- Paginación de productos
- Filtros y búsqueda
- Logs
- Tests

---

## 🧠 Buenas prácticas clave

- No meter lógica en controllers
- Usar services siempre
- Manejar errores correctamente
- Usar variables de entorno (.env)

---

## ⚡ Estrategia recomendada

1. Construir este MVP rápido
2. Validar funcionalidad
3. Escalar/refactorizar si el proyecto crece

---

Con esto tienes un backend listo para conectar con cualquier frontend (Angular, React, etc.). 🚀
