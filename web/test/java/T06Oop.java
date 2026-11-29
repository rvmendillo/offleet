import java.util.*;
import java.util.function.*;

interface Shape extends Comparable<Shape> {
    double area();
    default String describe() { return name() + " with area " + String.format("%.2f", area()); }
    String name();
    static Shape unit() { return new Square(1); }
    default int compareTo(Shape o) { return Double.compare(area(), o.area()); }
}

abstract class Base implements Shape {
    static int created = 0;
    protected final int id;
    Base() { id = ++created; init(); }
    void init() { }
    public String name() { return getClass().getSimpleName() + "#" + id; }
    @Override public String toString() { return name(); }
}

class Square extends Base {
    private final double side;
    String note = "plain";
    Square(double side) { super(); this.side = side; }
    @Override void init() { note = "init-called(note=" + note + ")"; }
    public double area() { return side * side; }
}

class Circle extends Base {
    final double r;
    Circle(double r) { this.r = r; }
    public double area() { return Math.PI * r * r; }
    @Override public String describe() { return "round " + super.describe(); }
}

record Point(int x, int y) implements Comparable<Point> {
    Point {
        if (x < -1000) throw new IllegalArgumentException("x");
    }
    Point(int v) { this(v, v); }
    int dist() { return Math.abs(x) + Math.abs(y); }
    public int compareTo(Point o) { return x != o.x ? Integer.compare(x, o.x) : Integer.compare(y, o.y); }
    static Point origin() { return new Point(0, 0); }
}

enum Op implements IntBinaryOperator {
    ADD("+") { public int applyAsInt(int a, int b) { return a + b; } },
    SUB("-") { public int applyAsInt(int a, int b) { return a - b; } },
    MUL("*") { public int applyAsInt(int a, int b) { return a * b; } };
    final String sym;
    Op(String sym) { this.sym = sym; }
}

interface Greeter { default String greet() { return "hello"; } }
class Polite implements Greeter { public String greet() { return "polite " + Greeter.super.greet(); } }

enum Color { RED, GREEN, BLUE; Color next() { return values()[(ordinal() + 1) % values().length]; } }

class Counter {
    private static int instances;
    private int count;
    static { instances = 100; }
    { count = 10; }
    Counter() { instances++; }
    Counter(int start) { this(); count = start; }
    Counter inc() { count++; return this; }
    int get() { return count; }
    static int instances() { return instances; }
}

class Node<T extends Comparable<T>> {
    T val;
    Node<T> left, right;
    Node(T val) { this.val = val; }
    void insert(T v) {
        if (v.compareTo(val) < 0) { if (left == null) left = new Node<>(v); else left.insert(v); }
        else { if (right == null) right = new Node<>(v); else right.insert(v); }
    }
    void inorder(List<T> out) { if (left != null) left.inorder(out); out.add(val); if (right != null) right.inorder(out); }
}

class Pair<A, B> {
    final A first; final B second;
    Pair(A a, B b) { first = a; second = b; }
    <C> Pair<A, C> withSecond(C c) { return new Pair<>(first, c); }
    static <X> Pair<X, X> twin(X x) { return new Pair<>(x, x); }
    @Override public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        Pair<?, ?> p = (Pair<?, ?>) o;
        return Objects.equals(first, p.first) && Objects.equals(second, p.second);
    }
    @Override public int hashCode() { return Objects.hash(first, second); }
    @Override public String toString() { return "(" + first + ", " + second + ")"; }
}

class Animal {
    String sound() { return "..."; }
    static String kind() { return "animal"; }
    String speak() { return kind() + " says " + sound(); }
}
class Dog extends Animal {
    @Override String sound() { return "woof"; }
    static String kind() { return "dog"; }
    String parent() { return super.sound() + "/" + super.speak(); }
}

public class T06Oop {
    int field = 5;
    static int sfield = 7;

    class Inner {
        int v = field * 2;
        int outerField() { return field + v; }
    }

    static class Nested {
        int v = sfield + 1;
    }

    interface Visitor<R> { R visit(int x); }

    int useInner() {
        Inner in = new Inner();
        field = 100;
        return in.outerField() + new Inner().v;
    }

    static <T extends Comparable<T>> T maxOf(List<T> xs) {
        T best = xs.get(0);
        for (T x : xs) if (x.compareTo(best) > 0) best = x;
        return best;
    }

    static int sumAll(int... xs) { int s = 0; for (int x : xs) s += x; return s; }

    public static void main(String[] args) {
        List<Shape> shapes = new ArrayList<>(List.of(new Square(2), new Circle(1), new Square(1.5), Shape.unit()));
        Collections.sort(shapes);
        System.out.println(shapes);
        for (Shape s : shapes) System.out.println(s.describe());
        System.out.println(((Square) shapes.get(0)).note + " " + Base.created);
        Object o = shapes.get(1);
        if (o instanceof Circle c && c.r > 0) System.out.println("circle r=" + c.r);
        if (!(o instanceof Square sq)) System.out.println("not square: " + o);
        else System.out.println("square " + sq.area());
        Point p = new Point(3, 4), q = new Point(3, 4), r = new Point(7);
        System.out.println(p + " " + p.equals(q) + " " + (p == q) + " " + (p.hashCode() == q.hashCode()) + " " + p.x() + " " + r + " " + p.dist() + " " + Point.origin());
        TreeSet<Point> pts = new TreeSet<>(List.of(new Point(2, 1), new Point(1, 5), new Point(2, 0), new Point(1, 5)));
        System.out.println(pts + " " + new HashSet<>(List.of(p, q, r)).size());
        try { new Point(-2000, 0); } catch (IllegalArgumentException e) { System.out.println("bad point " + e.getMessage()); }
        for (Op op : Op.values()) System.out.println(op + " " + op.sym + " " + op.applyAsInt(6, 3) + " " + op.ordinal() + " " + op.name());
        System.out.println(Op.valueOf("MUL").applyAsInt(7, 7) + " " + Op.ADD.compareTo(Op.MUL) + " " + Color.BLUE.next() + " " + Color.valueOf("GREEN").ordinal());
        try { Color.valueOf("PINK"); } catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }
        Map<Color, Integer> em = new HashMap<>();
        for (Color c : Color.values()) em.put(c, c.name().length());
        System.out.println(em.get(Color.GREEN) + " " + em.size());
        Color c0 = Color.GREEN;
        switch (c0) {
            case RED: System.out.println("red"); break;
            case GREEN: System.out.println("green");
            case BLUE: System.out.println("fallthrough blue"); break;
        }
        String label = switch (c0) { case RED -> "r"; case GREEN -> "g"; case BLUE -> { String x = "b"; yield x + x; } };
        System.out.println(label);
        System.out.println(new Polite().greet());
        Counter ct = new Counter(5).inc().inc();
        Counter ct2 = new Counter();
        System.out.println(ct.get() + " " + ct2.get() + " " + Counter.instances());
        Node<Integer> root = new Node<>(50);
        for (int v : new int[]{30, 70, 20, 40, 60, 80, 35}) root.insert(v);
        List<Integer> sorted = new ArrayList<>();
        root.inorder(sorted);
        System.out.println(sorted + " " + maxOf(sorted) + " " + maxOf(List.of("pear", "apple", "zoo")));
        Pair<String, Integer> pr = new Pair<>("a", 1);
        Pair<String, Double> pr2 = pr.withSecond(2.5);
        System.out.println(pr + " " + pr2 + " " + Pair.twin("z") + " " + pr.equals(new Pair<>("a", 1)) + " " + new HashSet<>(List.of(pr, new Pair<>("a", 1))).size());
        Animal a = new Dog();
        System.out.println(a.speak() + " " + a.sound() + " " + Animal.kind() + " " + Dog.kind() + " " + ((Dog) a).parent());
        T06Oop outer = new T06Oop();
        System.out.println(outer.useInner() + " " + new Nested().v + " " + outer.new Inner().v);
        Visitor<String> v = x -> "v" + x;
        Visitor<Integer> anon = new Visitor<>() {
            int calls = 0;
            public Integer visit(int x) { calls++; return x * x + calls; }
        };
        System.out.println(v.visit(3) + " " + anon.visit(4) + " " + anon.visit(4));
        int base = 10;
        class Local {
            int add(int x) { return x + base + sfield; }
        }
        System.out.println(new Local().add(1) + " " + sumAll() + " " + sumAll(1, 2, 3) + " " + sumAll(new int[]{4, 5}));
        Comparator<String> byLen = new Comparator<String>() {
            @Override public int compare(String x, String y) { return Integer.compare(x.length(), y.length()); }
        };
        List<String> ws = new ArrayList<>(List.of("ccc", "a", "bb", "dddd"));
        ws.sort(byLen.reversed());
        System.out.println(ws);
        Runnable task = () -> System.out.println("run " + sfield);
        task.run();
        Supplier<List<String>> sup = ArrayList::new;
        List<String> made = sup.get();
        made.add("x");
        Function<Integer, int[]> mk = int[]::new;
        BiFunction<String, Integer, Character> at = String::charAt;
        Function<String, Integer> len = String::length;
        UnaryOperator<String> up = String::toUpperCase;
        System.out.println(made + " " + mk.apply(3).length + " " + at.apply("hello", 1) + " " + len.apply("four") + " " + up.apply("shout") + " " + len.andThen(x -> x * 2).apply("abc"));
        Iterable<Integer> range = () -> new Iterator<>() {
            int i = 0;
            public boolean hasNext() { return i < 3; }
            public Integer next() { return i++; }
        };
        for (int x : range) System.out.print(x + ";");
        System.out.println();
        Object[] objs = {1, "two", 3.0, 'c', null, new int[0], List.of()};
        StringBuilder kinds = new StringBuilder();
        for (Object ob : objs) {
            String k;
            if (ob instanceof Integer i) k = "Integer" + (i + 1);
            else if (ob instanceof String s) k = "String" + s.length();
            else if (ob instanceof Double d) k = "Double" + d;
            else if (ob instanceof Character ch) k = "Char" + (char) (ch + 1);
            else if (ob instanceof int[] arr) k = "int[]" + arr.length;
            else if (ob instanceof List<?> l) k = "List" + l.size();
            else k = "null";
            kinds.append(k).append(' ');
        }
        System.out.println(kinds.toString().trim());
        Object strObj = "x";
        try { Integer bad = (Integer) strObj; System.out.println(bad); } catch (ClassCastException e) { System.out.println("CCE"); }
        System.out.println(new Square(3).getClass().getSimpleName() + " " + "s".getClass().getName() + " " + new int[0].getClass().getSimpleName() + " " + Integer.valueOf(1).getClass().getName());
    }
}
