import java.util.*;
// EXPECT: compile error
public class E24Abstract {
    static abstract class A { abstract void m(); } static void f() { new A(); }
    public static void main(String[] args) { }
}
