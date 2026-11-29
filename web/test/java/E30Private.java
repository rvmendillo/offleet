import java.util.*;
// EXPECT: compile error
public class E30Private {
    static class P { private P() {} } static class Q extends P { Q() { super(1); } }
    public static void main(String[] args) { }
}
