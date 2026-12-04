INSERT IGNORE INTO restaurants (id,name,cuisine,rating,eta,category,color) VALUES
(1,'The Biryani House','Hyderabadi · North Indian',4.5,'25–35 min','Biryani','#a34c26'),
(2,'Crust & Co.','Pizza · Italian',4.4,'30–40 min','Pizza','#ab6238'),
(3,'The Burger Club','Burgers · American',4.3,'20–30 min','Burgers','#84612d'),
(4,'Southern Table','South Indian · Vegetarian',4.6,'20–30 min','South Indian','#65784c'),
(5,'Sweet Studio','Desserts · Bakery',4.5,'25–35 min','Desserts','#985c69');
INSERT IGNORE INTO menu_items (id,restaurant_id,name,description,price,veg,image) VALUES
(101,1,'Hyderabadi chicken biryani','Fragrant basmati rice, slow-cooked chicken and spices.',249,0,'https://images.unsplash.com/photo-1563379091339-03246963d51a?w=640&auto=format&fit=crop&q=80'),
(102,1,'Paneer biryani','Spiced paneer, basmati rice and fresh herbs.',219,1,'https://images.unsplash.com/photo-1563379091339-03246963d51a?w=640&auto=format&fit=crop&q=80'),
(201,2,'Margherita pizza','Tomato, mozzarella and fresh basil.',229,1,'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=640&auto=format&fit=crop&q=80'),
(202,2,'Farmhouse pizza','Bell peppers, onion, mushrooms and cheese.',329,1,'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=640&auto=format&fit=crop&q=80'),
(301,3,'Classic chicken burger','Grilled chicken, crisp lettuce and house sauce.',189,0,'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=640&auto=format&fit=crop&q=80'),
(302,3,'Crispy veg burger','Crunchy vegetable patty and tangy dressing.',149,1,'https://images.unsplash.com/photo-1550547660-d9450f859349?w=640&auto=format&fit=crop&q=80'),
(401,4,'Masala dosa','Crispy dosa, potato masala, chutney and sambar.',119,1,''),
(402,4,'Idli and vada','Steamed idli, golden vada and traditional sides.',99,1,''),
(501,5,'Chocolate brownie','Rich chocolate brownie with a soft centre.',139,1,'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=640&auto=format&fit=crop&q=80'),
(502,5,'Vanilla ice cream','Creamy vanilla ice cream, two scoops.',109,1,'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=640&auto=format&fit=crop&q=80');
