import java.util.*;
// EXPECT: compile error
public class E25NotImpl {
    interface I { void m(); } static class C implements I { }
    public static void main(String[] args) { }
}
